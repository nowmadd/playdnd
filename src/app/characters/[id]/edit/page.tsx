import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CharacterWizard } from "@/components/wizard/CharacterWizard";
import { getCharacter } from "@/lib/characters";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Edit character" };

export default function EditCharacterPage({ params }: PageProps<"/characters/[id]/edit">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-surface" />}>
        <EditGate params={params} />
      </Suspense>
    </div>
  );
}

async function EditGate({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  if (!user) {
    return (
      <p className="text-muted">
        <Link href="/signin" className="text-accent underline">Sign in</Link> to edit this character.
      </p>
    );
  }
  const character = await getCharacter(user.id, id);
  if (!character) notFound();

  // Database fields (id, level, dates) ride along harmlessly: the save action's schema drops them.
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold">Edit {character.name}</h1>
        <Link href={`/characters/${character.id}`} className="text-sm text-muted hover:text-foreground">
          Cancel
        </Link>
      </div>
      <CharacterWizard initial={character} characterId={character.id} />
    </>
  );
}
