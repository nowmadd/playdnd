"use client";

import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import type { RollResult } from "@/lib/vtt/dice";
import type { TableEvent } from "@/lib/vtt/table";
import { useLocalSetting } from "./useLocalSetting";

const DICE_VALUES = ["on", "off"] as const;
/** Whether this device shows the dice animation (each player chooses; on by default). */
export function useDiceSetting(): [boolean, (on: boolean) => void] {
  const [v, set] = useLocalSetting("hearthtable.dice", "on", DICE_VALUES);
  return [v === "on", (on) => set(on ? "on" : "off")];
}

const subscribeMotion = (cb: () => void) => {
  const m = window.matchMedia("(prefers-reduced-motion: reduce)");
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** The rolls in a log line, each with a name. */
export function rollsOf(e: TableEvent): { label: string; roll: RollResult }[] {
  if (e.rolls?.length) return e.rolls;
  if (e.roll) return [{ label: e.label ?? "", roll: e.roll }];
  return [];
}

const TUMBLE_MS = 900;
const SHOW_MS = 2600;

/**
 * Dice thrown across the table whenever anyone rolls: everyone at the table sees the same dice
 * (the server rolls them; this only shows the result). Tap to skip.
 */
export function DiceTray({ queue, onDone }: { queue: TableEvent[]; onDone: (id: string) => void }) {
  const reduced = useSyncExternalStore(subscribeMotion, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);
  const e = queue[0];
  if (!e) return null;
  return <Throw key={e.id} e={e} reduced={reduced} more={queue.length - 1} onDone={() => onDone(e.id)} />;
}

function Throw({ e, reduced, more, onDone }: { e: TableEvent; reduced: boolean; more: number; onDone: () => void }) {
  const [tick, setTick] = useState(0);
  const [settled, setSettled] = useState(reduced);
  // Hurry when more rolls are waiting.
  const show = more > 0 ? SHOW_MS * 0.6 : SHOW_MS;
  const finish = useEffectEvent(() => onDone());

  useEffect(() => {
    const spin = reduced ? undefined : setInterval(() => setTick((t) => t + 1), 70);
    const stop = setTimeout(() => {
      if (spin) clearInterval(spin);
      setSettled(true);
    }, reduced ? 0 : TUMBLE_MS);
    const end = setTimeout(() => finish(), show);
    return () => {
      if (spin) clearInterval(spin);
      clearTimeout(stop);
      clearTimeout(end);
    };
  }, [reduced, show]);

  const groups = rollsOf(e).slice(0, 3);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[22%] z-40 flex justify-center px-3">
      <button
        type="button"
        onClick={onDone}
        aria-label="Skip the dice"
        className="dice-pop pointer-events-auto flex max-w-[min(94vw,520px)] flex-col items-center gap-2 rounded-2xl border border-accent/40 bg-black/75 px-4 py-3 text-white shadow-2xl backdrop-blur"
      >
        <div className="text-xs text-white/80">
          <span className="font-semibold text-accent">{e.name}</span>
          {e.label && !e.rolls?.length ? ` · ${e.label}` : ""}
          {e.to ? " · hidden" : ""}
          {more > 0 ? ` · ${more} more` : ""}
        </div>
        {groups.map((g, gi) => (
          <Group key={gi} label={e.rolls?.length ? g.label : ""} roll={g.roll} tick={tick + gi * 5} settled={settled} />
        ))}
      </button>
    </div>
  );
}

function Group({ label, roll, tick, settled }: { label: string; roll: RollResult; tick: number; settled: boolean }) {
  const dice = roll.terms.flatMap((t, ti) => (t.sides ? t.rolls.map((v, i) => ({ key: `${ti}-${i}`, sides: t.sides!, value: v, kept: t.kept[i] !== false })) : []));
  const flat = roll.terms.filter((t) => !t.sides).reduce((n, t) => n + t.sign * t.value, 0);
  const shown = dice.slice(0, 12);
  const crit = roll.natural === 20 ? "text-success" : roll.natural === 1 ? "text-danger" : "text-white";
  return (
    <div className="flex flex-col items-center gap-1">
      {label && <div className="text-[11px] uppercase tracking-wide text-white/70">{label}</div>}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {shown.map((d, i) => (
          <Die key={d.key} sides={d.sides} value={settled ? d.value : ((tick * 7 + i * 13 + 3) % d.sides) + 1} kept={!settled || d.kept} rolling={!settled} delay={i * 40} />
        ))}
        {dice.length > shown.length && <span className="text-xs text-white/70">+{dice.length - shown.length} dice</span>}
        {flat !== 0 && <span className="text-sm font-semibold text-white/80">{flat > 0 ? `+${flat}` : flat}</span>}
        <span className={`ml-1 font-display text-3xl font-bold transition-opacity duration-300 ${settled ? "opacity-100" : "opacity-0"} ${crit}`}>= {roll.total}</span>
      </div>
      {settled && roll.natural && <div className={`text-xs font-semibold ${crit}`}>{roll.natural === 20 ? "Natural 20!" : "Natural 1"}</div>}
    </div>
  );
}

// A flat outline for each kind of die.
const SHAPES: Record<string, string> = {
  4: "50,6 95,90 5,90",
  6: "12,12 88,12 88,88 12,88",
  8: "50,4 94,50 50,96 6,50",
  10: "50,4 92,40 50,96 8,40",
  12: "50,4 95,37 78,92 22,92 5,37",
  20: "50,3 92,26 92,74 50,97 8,74 8,26",
};

function Die({ sides, value, kept, rolling, delay }: { sides: number; value: number; kept: boolean; rolling: boolean; delay: number }) {
  const shape = SHAPES[sides] ?? (sides === 100 ? SHAPES[10] : SHAPES[20]);
  const color = sides === 20 ? "#c9a227" : sides === 100 || sides === 10 ? "#7c5cbf" : sides === 12 ? "#2f8f6b" : sides === 8 ? "#3a73c4" : sides === 6 ? "#b8483e" : "#c2702e";
  return (
    <span className={`relative inline-flex h-11 w-11 items-center justify-center ${rolling ? "dice-tumble" : "dice-land"} ${kept ? "" : "opacity-35"}`} style={{ animationDelay: `${delay}ms` }} title={`d${sides}${kept ? "" : " (dropped)"}`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full drop-shadow-[0_2px_3px_rgba(0,0,0,0.7)]" aria-hidden>
        <polygon points={shape} fill={color} stroke="rgba(255,255,255,0.85)" strokeWidth="4" strokeLinejoin="round" />
      </svg>
      <span className={`relative text-sm font-bold ${kept ? "" : "line-through"}`} style={{ textShadow: "0 1px 2px rgba(0,0,0,0.8)", paddingTop: sides === 4 ? 10 : 0 }}>
        {value}
      </span>
    </span>
  );
}
