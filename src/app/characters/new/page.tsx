import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CharacterWizard } from "@/components/wizard/CharacterWizard";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "New character" };

export default function NewCharacterPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-bold">Create a character</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-surface" />}>
        <WizardGate />
      </Suspense>
    </div>
  );
}

async function WizardGate() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-muted">
        <Link href="/signin" className="text-accent underline">Sign in</Link> to create and save a character.
      </p>
    );
  }
  return <CharacterWizard />;
}
