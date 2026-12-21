import { afterAll, describe, expect, it, vi } from "vitest";

// Live test against the database in .env.local. Run with: npm run test:db
// Creates throwaway users with @example.test emails and deletes them afterwards.
const enabled = process.env.npm_lifecycle_event === "test:db";
if (enabled) process.loadEnvFile(".env.local");
delete process.env.SMTP_HOST; // never email the fake test addresses; codes go to the console instead
const { authenticate, startRegistration, verifyRegistration } = await import("@/lib/auth/accounts");
const { getDb, getMongoClient } = await import("@/lib/db");

const tag = Date.now().toString(36);
const emailA = `itest-a-${tag}@example.test`;
const emailB = `itest-b-${tag}@example.test`;
const userA = `itest_a_${tag}`;
const userB = `itest_b_${tag}`;

function captureCode(): () => string {
  const spy = vi.spyOn(console, "log");
  return () => {
    const line = spy.mock.calls.map((c) => String(c[0])).reverse().find((l) => l.includes("Verification code"));
    spy.mockRestore();
    return line!.slice(-6);
  };
}

afterAll(async () => {
  if (!enabled) return;
  const db = getDb();
  await db.collection("users").deleteMany({ email: { $in: [emailA, emailB] } });
  await db.collection("pending_registrations").deleteMany({ email: { $in: [emailA, emailB] } });
  await getMongoClient().close();
}, 30_000);

describe.skipIf(!enabled)("accounts (live database)", { timeout: 30_000 }, () => {
  it("registers, verifies and logs in a new user", async () => {
    const read = captureCode();
    expect(await startRegistration({ username: userA, email: emailA, password: "hunter2hunter2" })).toEqual({ ok: true });
    const code = read();
    expect(await authenticate(userA, "hunter2hunter2")).toEqual({ ok: false, reason: "invalid" }); // not verified yet
    const wrong = code === "000000" ? "111111" : "000000";
    expect((await verifyRegistration(emailA, wrong)).ok).toBe(false);
    expect(await verifyRegistration(emailA, code)).toEqual({ ok: true, merged: false });
    const ok = await authenticate(userA.toUpperCase(), "hunter2hunter2"); // usernames are case-insensitive
    expect(ok.ok).toBe(true);
    expect(await authenticate(userA, "wrong-password")).toEqual({ ok: false, reason: "invalid" });
    expect((await startRegistration({ username: userA, email: emailB, password: "hunter2hunter2" })).ok).toBe(false); // taken
  });

  it("merges into an existing Google account with the same email", async () => {
    const users = getDb().collection("users");
    const { insertedId } = await users.insertOne({ name: "Google Person", email: emailB, image: null, emailVerified: null });
    const read = captureCode();
    expect((await startRegistration({ username: userB, email: emailB, password: "swordfish123" })).ok).toBe(true);
    expect(await verifyRegistration(emailB, read())).toEqual({ ok: true, merged: true });
    expect(await users.countDocuments({ email: emailB })).toBe(1);
    const login = await authenticate(userB, "swordfish123");
    expect(login.ok && login.user.id).toBe(insertedId.toHexString());
    // A second sign-up for the same email is refused now that it has a password.
    expect((await startRegistration({ username: `${userB}x`, email: emailB, password: "swordfish123" })).ok).toBe(false);
  });
});
