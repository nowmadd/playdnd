"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { savePlay } from "@/app/characters/actions";
import { emptyPlay, settle, type PlayState } from "@/lib/character/play";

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

/** Holds a character's play state and saves every change, one save at a time and in order. */
export function PlayProvider({ characterId, initial, children }: { characterId?: string; initial?: PlayState; children: React.ReactNode }) {
  const [play, setPlay] = useState<PlayState>(() => ({ ...emptyPlay(), ...initial }));
  const [error, setError] = useState<string>();
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef(play);

  const update = useCallback(
    (change: (p: PlayState) => PlayState) => {
      const next = settle(latest.current, change(latest.current));
      if (next === latest.current) return;
      latest.current = next;
      setPlay(next);
      if (!characterId) return;
      queue.current = queue.current.then(async () => {
        try {
          const res = await savePlay(characterId, next);
          setError(res.ok ? undefined : res.error);
        } catch {
          setError("Couldn't save. Check your connection.");
        }
      });
    },
    [characterId],
  );

  const enqueue = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(task);
    queue.current = run.catch(() => undefined);
    return run;
  }, []);

  return <PlayContext.Provider value={{ play, editable: !!characterId, update, enqueue, error }}>{children}</PlayContext.Provider>;
}

/** A die roll for the buttons on the sheet. */
export const rollDie = (sides: number) => 1 + Math.floor(Math.random() * sides);
