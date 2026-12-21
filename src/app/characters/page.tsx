import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listCharacters } from "@/lib/characters";
import { getBackground, getClass, getSpecies } from "@/lib/rules";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "My characters" };

export default function CharactersPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold">My characters</h1>
        <Link href="/characters/new" className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-background hover:bg-accent-strong">
          New character
        </Link>
      </div>
      <Suspense fallback={<ListSkeleton />}>
        <CharacterList />
      </Suspense>
    </div>
  );
}

async function CharacterList() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-muted">
        <Link href="/signin" className="text-accent underline">Sign in</Link> to see your characters.
      </p>
    );
  }

  const characters = await listCharacters(user.id);
  if (characters.length === 0) {
    return <p className="text-muted">No characters yet. Create your first one to get started.</p>;
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {characters.map((c) => (
        <li key={c.id}>
          <Link href={`/characters/${c.id}`} className="flex items-center gap-4 rounded-xl border border-border bg-surface p-4 hover:border-accent">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-accent/60 bg-gradient-to-br from-accent/40 via-surface-2 to-background font-display text-2xl font-bold">
              {c.portrait ? (
                // A small data URL stored with the character.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.portrait} alt="" className="h-full w-full object-cover" />
              ) : (
                c.name.slice(0, 1).toUpperCase()
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-display text-xl font-semibold">{c.name}</span>
              <span className="mt-1 block text-sm text-muted">
                Level {c.level} {getSpecies(c.speciesId)?.name} {getClass(c.classId)?.name}
              </span>
              <span className="mt-0.5 block text-xs text-muted">{getBackground(c.backgroundId)?.name}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl bg-surface" />
      ))}
    </div>
  );
}
