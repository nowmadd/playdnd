"use client";

import { useActionState } from "react";
import { loginWithPassword, type LoginState } from "@/app/signin/actions";
import { inputClass } from "@/components/wizard/ui";

export function PasswordLoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginWithPassword, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Username
        <input name="username" required autoComplete="username" maxLength={20} className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Password
        <input name="password" type="password" required autoComplete="current-password" maxLength={128} className={inputClass} />
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="rounded-md bg-accent px-4 py-2.5 font-semibold text-background hover:bg-accent-strong disabled:opacity-50">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
