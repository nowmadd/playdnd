import type { Metadata } from "next";
import { SignupFlow } from "@/components/auth/SignupFlow";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <div className="mx-auto max-w-sm rounded-xl border border-border bg-surface p-8">
      <SignupFlow />
    </div>
  );
}
