import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CharacterSheet } from "@/components/CharacterSheet";
import { DeleteCharacterButton } from "@/components/DeleteCharacterButton";
import { getCharacter } from "@/lib/characters";
import { getCurrentUser } from "@/lib/session";
import { deleteCharacter } from "../actions";

export default function CharacterPage({ params }: PageProps<"/characters/[id]">) {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/characters" className="text-sm text-muted hover:text-foreground">
        ← My characters
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-surface" />}>
        <Sheet params={params} />
      </Suspense>
    </div>
  );
}

async function Sheet({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  if (!user) {
    return (
      <p className="text-muted">
        <Link href="/signin" className="text-accent underline">Sign in</Link> to view this character.
      </p>
    );
  }

  const character = await getCharacter(user.id, id);
  if (!character) notFound();

  const goal = character.build;
  return (
    <>
      {goal && goal.targetLevel > character.level && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/50 bg-accent/10 p-3 text-sm">
          <span>
            This character is being built to start at <strong>level {goal.targetLevel}</strong> (now level {character.level}).
          </span>
          <Link href={`/characters/${character.id}/level-up`} className="rounded-md bg-accent px-4 py-2 font-semibold text-background hover:bg-accent-strong">
            Continue to level {goal.targetLevel}
          </Link>
        </div>
      )}
      <div className="flex justify-end">
        <Link
          href={`/characters/${character.id}/edit`}
          className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-background hover:bg-accent-strong"
        >
          Edit character
        </Link>
      </div>
      <CharacterSheet
        character={character}
        level={character.level}
        characterId={character.id}
        play={character.play}
        playRev={character.playRev ?? 0}
        portrait={character.portrait}
        advancement={character.advancement ?? []}
        current={character.current}
      />
      <form action={deleteCharacter} className="border-t border-border pt-6">
        <input type="hidden" name="id" value={character.id} />
        <DeleteCharacterButton name={character.name} />
      </form>
    </>
  );
}
