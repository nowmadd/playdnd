import type { Metadata } from "next";
import Link from "next/link";
import { PasswordLoginForm } from "@/components/auth/PasswordLoginForm";
import { signInWithProvider } from "./actions";

export const metadata: Metadata = { title: "Sign in" };

const PROVIDERS = [
  { id: "discord", name: "Discord" },
  { id: "google", name: "Google" },
] as const;

export default function SignInPage() {
  return (
    <div className="mx-auto max-w-sm rounded-xl border border-border bg-surface p-8">
      <h1 className="font-display text-2xl font-bold">Sign in</h1>
      <p className="mt-2 text-sm text-muted">Sign in to save characters and join games.</p>

      <div className="mt-6">
        <PasswordLoginForm />
      </div>

      <div className="my-6 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
      </div>

      <div className="flex flex-col gap-3">
        {PROVIDERS.map((p) => (
          <form key={p.id} action={signInWithProvider.bind(null, p.id)}>
            <button className="w-full rounded-md border border-border bg-surface-2 px-4 py-2.5 font-medium hover:border-accent">
              Continue with {p.name}
            </button>
          </form>
        ))}
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        No account?{" "}
        <Link href="/signup" className="text-accent underline">
          Create one
        </Link>
      </p>
    </div>
  );
}
