import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { MongoServerError, ObjectId } from "mongodb";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { sendVerificationEmail } from "@/lib/email";
import { getDummyHash, hashPassword, verifyPassword } from "./password";

// Username + password accounts with email verification.
//
// A sign-up waits in `pending_registrations` until its email code is verified,
// so `users` only ever holds verified emails. On verification, if a user with
// that email already exists (e.g. from Google), the username and password are
// added to that user instead of creating a second account.

const CODE_TTL_MS = 15 * 60 * 1000; // a code is valid for 15 minutes
const PENDING_TTL_MS = 24 * 60 * 60 * 1000; // unverified sign-ups are deleted after a day
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_SENDS = 5;
const MAX_CODE_ATTEMPTS = 5;
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

export const registrationSchema = z.object({
  username: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_]{3,20}$/, "Username must be 3–20 letters, numbers or underscores."),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be at most 128 characters."),
});
export type Registration = z.infer<typeof registrationSchema>;

interface UserDoc {
  _id: ObjectId;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  emailVerified?: Date | null;
  username?: string;
  usernameLower?: string;
  passwordHash?: string;
  failedLogins?: number;
  lockedUntil?: Date;
}

interface PendingDoc {
  email: string;
  username: string;
  usernameLower: string;
  passwordHash: string;
  codeHash: string;
  codeExpiresAt: Date;
  attempts: number;
  sends: number;
  lastSentAt: Date;
  expiresAt: Date; // TTL index removes the document after this
}

const users = () => getDb().collection<UserDoc>("users");
const pending = () => getDb().collection<PendingDoc>("pending_registrations");

let indexesReady: Promise<unknown> | undefined;
function ensureIndexes() {
  indexesReady ??= Promise.all([
    users().createIndex(
      { usernameLower: 1 },
      { unique: true, partialFilterExpression: { usernameLower: { $type: "string" } } },
    ),
    users().createIndex({ email: 1 }),
    pending().createIndex({ email: 1 }, { unique: true }),
    pending().createIndex({ usernameLower: 1 }),
    pending().createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]).catch((err) => {
    indexesReady = undefined; // retry on the next call
    throw err;
  });
  return indexesReady;
}

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set.");
  return s;
}

/** Codes are stored as an HMAC keyed with AUTH_SECRET, never in plain text. */
function hashCode(email: string, code: string): string {
  return createHmac("sha256", secret()).update(`${email}:${code}`).digest("hex");
}

function newCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/** Step 1 of sign-up: check the details, store them as pending, and email a code. */
export async function startRegistration(input: Registration): Promise<Result> {
  await ensureIndexes();
  const usernameLower = input.username.toLowerCase();
  const now = new Date();

  if (await users().findOne({ usernameLower }, { projection: { _id: 1 } })) {
    return { ok: false, error: "That username is taken." };
  }
  const reserved = await pending().findOne({ usernameLower, email: { $ne: input.email }, expiresAt: { $gt: now } });
  if (reserved) return { ok: false, error: "That username is taken." };

  const existing = await users().findOne({ email: input.email }, { projection: { passwordHash: 1 } });
  if (existing?.passwordHash) {
    return { ok: false, error: "An account with this email already has a password. Sign in instead." };
  }

  const previous = await pending().findOne({ email: input.email });
  if (previous && now.getTime() - previous.lastSentAt.getTime() < RESEND_COOLDOWN_MS) {
    return { ok: false, error: "A code was just sent to this email. Wait a minute before trying again." };
  }

  const code = newCode();
  await pending().replaceOne(
    { email: input.email },
    {
      email: input.email,
      username: input.username,
      usernameLower,
      passwordHash: await hashPassword(input.password),
      codeHash: hashCode(input.email, code),
      codeExpiresAt: new Date(now.getTime() + CODE_TTL_MS),
      attempts: 0,
      sends: 1,
      lastSentAt: now,
      expiresAt: new Date(now.getTime() + PENDING_TTL_MS),
    },
    { upsert: true },
  );
  await sendVerificationEmail(input.email, code);
  return { ok: true };
}

/** Email a fresh code for a pending sign-up. */
export async function resendCode(rawEmail: string): Promise<Result> {
  const email = rawEmail.trim().toLowerCase();
  const doc = await pending().findOne({ email, expiresAt: { $gt: new Date() } });
  // Same answer whether or not a sign-up exists, so this can't be used to probe emails.
  const generic: Result = { ok: true };
  if (!doc) return generic;

  const now = new Date();
  if (now.getTime() - doc.lastSentAt.getTime() < RESEND_COOLDOWN_MS) {
    return { ok: false, error: "Please wait a minute before asking for another code." };
  }
  if (doc.sends >= MAX_SENDS) {
    return { ok: false, error: "Too many codes requested. Start the sign-up again tomorrow." };
  }

  const code = newCode();
  await pending().updateOne(
    { email },
    {
      $set: { codeHash: hashCode(email, code), codeExpiresAt: new Date(now.getTime() + CODE_TTL_MS), attempts: 0, lastSentAt: now },
      $inc: { sends: 1 },
    },
  );
  await sendVerificationEmail(email, code);
  return generic;
}

/** Step 2 of sign-up: check the code, then create the user or merge into an existing one. */
export async function verifyRegistration(rawEmail: string, rawCode: string): Promise<Result<{ merged: boolean }>> {
  await ensureIndexes();
  const email = rawEmail.trim().toLowerCase();
  const code = rawCode.replace(/\s/g, "");
  const invalid = { ok: false as const, error: "That code is wrong or has expired." };
  if (!/^\d{6}$/.test(code)) return invalid;

  // Count the attempt before checking, so parallel guesses can't skip the limit.
  const doc = await pending().findOneAndUpdate(
    { email, expiresAt: { $gt: new Date() } },
    { $inc: { attempts: 1 } },
    { returnDocument: "after" },
  );
  if (!doc) return invalid;
  if (doc.attempts > MAX_CODE_ATTEMPTS) {
    return { ok: false, error: "Too many wrong codes. Ask for a new code." };
  }
  if (doc.codeExpiresAt < new Date()) return invalid;
  const a = Buffer.from(hashCode(email, code), "hex");
  const b = Buffer.from(doc.codeHash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return invalid;

  const now = new Date();
  const fields = { username: doc.username, usernameLower: doc.usernameLower, passwordHash: doc.passwordHash, emailVerified: now };

  try {
    // Existing account with this email (e.g. signed up with Google) and no password yet: merge.
    const merged = await users().updateOne({ email, passwordHash: { $exists: false } }, { $set: fields });
    if (merged.matchedCount === 0) {
      if (await users().findOne({ email }, { projection: { _id: 1 } })) {
        await pending().deleteOne({ email });
        return { ok: false, error: "An account with this email already has a password. Sign in instead." };
      }
      await users().insertOne({ _id: new ObjectId(), name: doc.username, email, image: null, ...fields });
    }
    await pending().deleteOne({ email });
    return { ok: true, merged: merged.matchedCount === 1 };
  } catch (err) {
    if (err instanceof MongoServerError && err.code === 11000) {
      return { ok: false, error: "That username was just taken. Sign up again with a different one." };
    }
    throw err;
  }
}

export type LoginFailure = "invalid" | "locked";

/** Check a username and password. Locks the account for 15 minutes after 5 failures in a row. */
export async function authenticate(
  username: string,
  password: string,
): Promise<{ ok: true; user: { id: string; name: string; email: string; image?: string } } | { ok: false; reason: LoginFailure }> {
  const user = await users().findOne({ usernameLower: username.trim().toLowerCase() });

  if (!user?.passwordHash) {
    await verifyPassword(password, await getDummyHash()); // keep timing the same as a real check
    return { ok: false, reason: "invalid" };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) return { ok: false, reason: "locked" };

  if (!(await verifyPassword(password, user.passwordHash))) {
    const failed = (user.failedLogins ?? 0) + 1;
    const lock = failed >= MAX_FAILED_LOGINS;
    await users().updateOne(
      { _id: user._id },
      lock ? { $set: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCKOUT_MS) } } : { $set: { failedLogins: failed } },
    );
    return { ok: false, reason: lock ? "locked" : "invalid" };
  }

  if (user.failedLogins || user.lockedUntil) {
    await users().updateOne({ _id: user._id }, { $unset: { failedLogins: "", lockedUntil: "" } });
  }
  return {
    ok: true,
    user: { id: user._id.toHexString(), name: user.username ?? user.name ?? "Adventurer", email: user.email ?? "", image: user.image ?? undefined },
  };
}
