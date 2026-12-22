"use client";

import { useEffect, useState } from "react";
import type { Monster } from "@/lib/rules/monstersSrd";

// The SRD monster list is large, so it's loaded the first time a monster is shown.
let loaded: Promise<typeof import("@/lib/rules/monstersSrd")> | undefined;
export const loadMonsters = () => (loaded ??= import("@/lib/rules/monstersSrd"));

export function useMonster(id: string | undefined): Monster | undefined {
  const [found, setFound] = useState<{ id: string; m?: Monster }>();
  useEffect(() => {
    if (!id) return;
    let live = true;
    void loadMonsters().then((mod) => {
      if (live) setFound({ id, m: mod.getMonster(id) });
    });
    return () => {
      live = false;
    };
  }, [id]);
  return found && found.id === id ? found.m : undefined;
}
