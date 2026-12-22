"use client";

import { lazy, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import type { Character } from "@/lib/character/schema";

// The full sheet is large: it loads the first time it's opened.
const CharacterSheet = lazy(() => import("@/components/CharacterSheet").then((m) => ({ default: m.CharacterSheet })));

/**
 * The whole character sheet in a large panel over the map, like the chat and party panels: the top
 * bar and the chat stay usable. Changes save as usual, and damage from the table shows up within a
 * few seconds (the sheet checks for it).
 */
export function FullSheet({ characterId, onClose, besideChat }: { characterId: string; onClose: () => void; besideChat: boolean }) {
  const [character, setCharacter] = useState<Character | { error: string }>();

  useEffect(() => {
    let live = true;
    fetch(`/api/characters/${characterId}/sheet`, { cache: "no-store" })
      .then(async (r) => (r.ok ? ((await r.json()) as Character) : { error: ((await r.json()) as { error?: string }).error ?? "Couldn't open the sheet." }))
      .catch(() => ({ error: "Couldn't reach the server." }))
      .then((c) => live && setCharacter(c));
    return () => {
      live = false;
    };
  }, [characterId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A spell's rules dialog closes first on its own.
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <aside
      aria-label="Character sheet"
      className={`absolute inset-x-0 bottom-0 z-30 flex h-[85dvh] flex-col rounded-t-2xl border border-border bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-2xl backdrop-blur lg:bottom-3 lg:left-3 lg:top-[calc(4.5rem+env(safe-area-inset-top))] lg:h-auto lg:rounded-xl lg:pb-0 ${besideChat ? "lg:right-[396px]" : "lg:right-3"}`}
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-border py-1 pl-4 pr-1">
        <span className="min-w-0 flex-1 truncate font-display font-semibold">{character && !("error" in character) ? character.name : "Character sheet"}</span>
        {character && !("error" in character) && (
          <Link href={`/characters/${characterId}/edit`} className="text-xs text-muted hover:text-foreground">
            Edit
          </Link>
        )}
        <button onClick={onClose} aria-label="Close the sheet" className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-foreground">
          ✕
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-6xl p-3 sm:p-4">
          {!character ? (
            <div className="h-96 animate-pulse rounded-xl bg-surface" />
          ) : "error" in character ? (
            <p className="text-danger">{character.error}</p>
          ) : (
            <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-surface" />}>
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
            </Suspense>
          )}
        </div>
      </div>
    </aside>
  );
}
