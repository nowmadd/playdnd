"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { register, resendVerification, verifyEmail } from "@/app/signup/actions";
import { inputClass } from "@/components/wizard/ui";

type Stage = "details" | "code" | "done";

export function SignupFlow() {
  const [stage, setStage] = useState<Stage>("details");
  const [email, setEmail] = useState("");
  /** The address a code was sent to in this visit; empty when the user came back with a code. */
  const [sentTo, setSentTo] = useState("");
  const [merged, setMerged] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [pending, start] = useTransition();

  const submitDetails = (form: FormData) =>
    start(async () => {
      setError(undefined);
      const result = await register({
        username: String(form.get("username") ?? ""),
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
      });
      if (!result.ok) return setError(result.error);
      setEmail(result.email);
      setSentTo(result.email);
      setNotice(undefined);
      setStage("code");
    });

  const submitCode = (form: FormData) =>
    start(async () => {
      setError(undefined);
      const result = await verifyEmail(sentTo || String(form.get("email") ?? ""), String(form.get("code") ?? ""));
      if (!result.ok) return setError(result.error);
      setMerged(result.merged);
      setStage("done");
    });

  const resend = () =>
    start(async () => {
      setError(undefined);
      const result = await resendVerification(email);
      if (!result.ok) setError(result.error);
      else setNotice("If a sign-up is waiting for this email, a new code is on its way.");
    });

  if (stage === "done") {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-2xl font-bold">Email verified</h1>
        <p className="text-sm text-muted">
          {merged
            ? "Your username and password were added to the account you already had with this email. You can sign in either way now."
            : "Your account is ready."}
        </p>
        <Link href="/signin" className="rounded-md bg-accent px-4 py-2.5 text-center font-semibold text-background hover:bg-accent-strong">
          Sign in
        </Link>
      </div>
    );
  }

  if (stage === "code") {
    return (
      <form action={submitCode} className="flex flex-col gap-3">
        <h1 className="font-display text-2xl font-bold">Check your email</h1>
        {sentTo ? (
          <p className="text-sm text-muted">
            We sent a 6-digit code to <span className="text-foreground">{sentTo}</span>. It expires in 15 minutes.
          </p>
        ) : (
          <label className="flex flex-col gap-1 text-sm">
            Email
            <input name="email" type="email" required autoComplete="email" value={email} className={inputClass} onChange={(e) => setEmail(e.target.value)} />
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm">
          Verification code
          <input
            name="code"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            placeholder="123456"
            className={`${inputClass} font-mono text-lg tracking-[0.4em]`}
          />
        </label>
        <Messages error={error} notice={notice} />
        <button disabled={pending} className="rounded-md bg-accent px-4 py-2.5 font-semibold text-background hover:bg-accent-strong disabled:opacity-50">
          {pending ? "Checking…" : "Verify email"}
        </button>
        <div className="flex justify-between text-sm">
          <button type="button" onClick={() => { setStage("details"); setError(undefined); }} className="text-muted hover:text-foreground">
            ← Change details
          </button>
          <button type="button" onClick={resend} disabled={pending || !email} className="text-accent hover:underline disabled:opacity-50">
            Send a new code
          </button>
        </div>
      </form>
    );
  }

  return (
    <form
      action={(form) => {
        if (form.get("password") !== form.get("confirm")) {
          setError("Passwords don't match.");
          return;
        }
        submitDetails(form);
      }}
      className="flex flex-col gap-3"
    >
      <h1 className="font-display text-2xl font-bold">Create an account</h1>
      <label className="flex flex-col gap-1 text-sm">
        Username
        <input name="username" required autoComplete="username" minLength={3} maxLength={20} pattern="[A-Za-z0-9_]{3,20}" className={inputClass} />
        <span className="text-xs text-muted">3–20 letters, numbers or underscores. You sign in with this.</span>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Email
        <input name="email" type="email" required autoComplete="email" defaultValue={email} className={inputClass} />
        <span className="text-xs text-muted">Only used to verify your account. Already signed in with Google? Use the same email to add a password to that account.</span>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Password
        <input name="password" type="password" required autoComplete="new-password" minLength={8} maxLength={128} className={inputClass} />
        <span className="text-xs text-muted">At least 8 characters.</span>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Confirm password
        <input name="confirm" type="password" required autoComplete="new-password" minLength={8} maxLength={128} className={inputClass} />
      </label>
      <Messages error={error} notice={notice} />
      <button disabled={pending} className="rounded-md bg-accent px-4 py-2.5 font-semibold text-background hover:bg-accent-strong disabled:opacity-50">
        {pending ? "Sending code…" : "Create account"}
      </button>
      <div className="flex justify-between text-sm text-muted">
        <Link href="/signin" className="hover:text-foreground">
          Have an account? Sign in
        </Link>
        <button type="button" onClick={() => { setStage("code"); setError(undefined); }} className="hover:text-foreground">
          I have a code
        </button>
      </div>
    </form>
  );
}

function Messages({ error, notice }: { error?: string; notice?: string }) {
  return (
    <>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {notice && <p className="text-sm text-success">{notice}</p>}
    </>
  );
}
