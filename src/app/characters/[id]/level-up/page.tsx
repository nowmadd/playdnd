import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LevelUpForm } from "@/components/LevelUpForm";
import { getCharacter } from "@/lib/characters";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Level up" };

export default function LevelUpPage({ params }: PageProps<"/characters/[id]/level-up">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-surface" />}>
        <LevelUpGate params={params} />
      </Suspense>
    </div>
  );
}

async function LevelUpGate({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  if (!user) {
    return (
      <p className="text-muted">
        <Link href="/signin" className="text-accent underline">Sign in</Link> to level up this character.
      </p>
    );
  }
  const character = await getCharacter(user.id, id);
  if (!character) notFound();

  return (
    <>
      <Link href={`/characters/${character.id}`} className="text-sm text-muted hover:text-foreground">
        ← Back to {character.name}
      </Link>
      {/* Keyed by level: Next keeps this page's state after leaving it, and picks must not carry into the next level. */}
      <LevelUpForm key={character.level} character={character} />
    </>
  );
}
