"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { savePlay } from "@/app/characters/actions";
import { emptyPlay, settle, type PlayState } from "@/lib/character/play";
import { TABLE_CHANGED } from "@/lib/vtt/table";

interface PlayContextValue {
  play: PlayState;
  /** False on the creation wizard's preview: nothing is saved and the controls are hidden. */
  editable: boolean;
  update: (change: (p: PlayState) => PlayState) => void;
  /** Run a server call after every pending save, so it sees the latest play state. */
  enqueue: <T>(task: () => Promise<T>) => Promise<T>;
  error?: string;
}

const PlayContext = createContext<PlayContextValue>({ play: emptyPlay(), editable: false, update: () => {}, enqueue: (task) => task() });

export const usePlay = () => useContext(PlayContext);

/** How often an open sheet checks for changes made elsewhere (damage from the DM's table). */
const CHECK_MS = 3000;

/**
 * Holds a character's play state and saves every change, one save at a time and in order.
 * Each save names the revision it started from. If the state changed elsewhere in the meantime
 * (the DM applied damage at the table), the unsaved changes are redone on top of the newer state.
 */
export function PlayProvider({ characterId, initial, initialRev = 0, children }: { characterId?: string; initial?: PlayState; initialRev?: number; children: React.ReactNode }) {
  const [play, setPlay] = useState<PlayState>(() => ({ ...emptyPlay(), ...initial }));
  const [error, setError] = useState<string>();
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef(play);
  const rev = useRef(initialRev);
  // Changes shown on the sheet but not saved yet, oldest first.
  const unsaved = useRef<((p: PlayState) => PlayState)[]>([]);

  const show = useCallback((p: PlayState) => {
    latest.current = p;
    setPlay(p);
  }, []);

  const flush = useCallback(async () => {
    if (!characterId || !unsaved.current.length) return;
    for (let attempt = 0; attempt < 4; attempt++) {
      const count = unsaved.current.length;
      try {
        const res = await savePlay(characterId, latest.current, rev.current);
        if (res.ok) {
          rev.current = res.rev;
          unsaved.current.splice(0, count);
          setError(undefined);
          return;
        }
        if (res.blocked) {
          // The rules refused the change (a second Action, HP over the maximum…): back to what's saved.
          unsaved.current = [];
          rev.current = res.blocked.rev;
          show(res.blocked.play);
          return setError(res.error);
        }
        if (!res.conflict) return setError(res.error);
        let p = res.conflict.play;
        for (const change of unsaved.current) p = settle(p, change(p));
        rev.current = res.conflict.rev;
        show(p);
      } catch {
        return setError("Couldn't save. Check your connection.");
      }
    }
    setError("Couldn't save: your character keeps changing elsewhere. Reload the page.");
  }, [characterId, show]);

  const update = useCallback(
    (change: (p: PlayState) => PlayState) => {
      const next = settle(latest.current, change(latest.current));
      if (next === latest.current) return;
      show(next);
      if (!characterId) return;
      unsaved.current.push(change);
      queue.current = queue.current.then(flush);
    },
    [characterId, flush, show],
  );

  const enqueue = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(task);
    queue.current = run.catch(() => undefined);
    return run;
  }, []);

  // Pick up changes made elsewhere while the sheet is open and has nothing waiting to save.
  useEffect(() => {
    if (!characterId) return;
    const check = async () => {
      if (document.visibilityState !== "visible" || unsaved.current.length) return;
      try {
        const res = await fetch(`/api/characters/${characterId}/play`, { cache: "no-store" });
        if (!res.ok) return;
        const now = (await res.json()) as { play?: PlayState; rev: number };
        if (now.rev > rev.current && !unsaved.current.length) {
          rev.current = now.rev;
          show({ ...emptyPlay(), ...now.play });
        }
      } catch {
        // Offline for a moment: try again on the next check.
      }
    };
    const timer = setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    // At the table, check as soon as it hears of a change.
    window.addEventListener(TABLE_CHANGED, check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener(TABLE_CHANGED, check);
    };
  }, [characterId, show]);

  return (
    <PlayContext.Provider value={{ play, editable: !!characterId, update, enqueue, error }}>
      {children}
      {error && (
        <div role="alert" className="sticky bottom-3 z-40 mx-auto mt-3 flex w-fit max-w-full items-center gap-3 rounded-lg border border-danger bg-surface px-4 py-2 text-sm text-danger shadow-2xl">
          <span>{error}</span>
          <button type="button" onClick={() => setError(undefined)} className="shrink-0 text-xs text-muted hover:text-foreground">
            OK
          </button>
        </div>
      )}
    </PlayContext.Provider>
  );
}

/** A die roll for the buttons on the sheet. */
export const rollDie = (sides: number) => 1 + Math.floor(Math.random() * sides);
