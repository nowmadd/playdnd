"use client";

import { useSyncExternalStore } from "react";

// Settings each device keeps for itself (dice animation, the small sheet), shared by every component using them.
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};

export function useLocalSetting<T extends string>(key: string, fallback: T, allowed: readonly T[]): [T, (v: T) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => {
      const v = localStorage.getItem(key) as T | null;
      return v && allowed.includes(v) ? v : fallback;
    },
    () => fallback,
  );
  const set = (v: T) => {
    localStorage.setItem(key, v);
    for (const l of listeners) l();
  };
  return [value, set];
}
