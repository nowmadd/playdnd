// Casting a spell with a higher-level slot ("Using a Higher-Level Spell Slot"): reads the spell's
// higher-level text and works out what each slot level gives. Pure; used by the spell details dialog.

import type { SpellDetails } from "./spellDetails";

const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const num = (s: string) => WORDS[s.toLowerCase()] ?? Number(s);

/** What casting with a slot of `slot` level gives, or null when the text has no per-level rule we can read. */
export function upcast(spellLevel: number, details: Pick<SpellDetails, "text" | "higher">, slot: number): string | null {
  const higher = details.higher;
  if (!higher || spellLevel < 1 || slot <= spellLevel) return null;
  const parts: string[] = [];
  const steps = (above: string) => slot - Number(above);

  // Dice: "increases by 1d6 for each spell slot level above 3"
  for (const m of higher.matchAll(/(?:increases?|rises?) by (\d+)d(\d+) for (?:each|every) (?:spell )?slot level above (\d)/gi)) {
    const n = steps(m[3]);
    if (n <= 0) continue;
    const extra = Number(m[1]) * n;
    const size = m[2];
    // The spell's own dice of that size, when its text has them ("takes 8d6 Fire damage").
    const text = details.text.filter((b): b is string => typeof b === "string").join(" ");
    const base = new RegExp(`(\\d+)d${size}\\b`).exec(text);
    parts.push(base ? `${Number(base[1]) + extra}d${size} (+${extra}d${size})` : `+${extra}d${size}`);
  }
  // A flat amount: "increase by 5 for each spell slot level above 2"
  for (const m of higher.matchAll(/(?:increases?|rises?) by (\d+)(?!d) for (?:each|every) (?:spell )?slot level above (\d)/gi)) {
    const n = steps(m[2]);
    if (n > 0) parts.push(`+${Number(m[1]) * n}`);
  }
  // More targets: "one additional creature for each spell slot level above 1"
  for (const m of higher.matchAll(/\b(a|an|one|two|three)(?: additional| more| extra)? ([a-z ]+?) for (?:each|every) (?:spell )?slot level above (\d)/gi)) {
    const n = steps(m[3]);
    if (n > 0 && /additional|more|extra/i.test(m[0])) parts.push(`+${num(m[1]) * n} ${m[2].replace(/^(additional|more|extra) /, "")}`);
  }
  // Summons: the stat block uses the slot's level.
  if (!parts.length && /slot's level (?:for|as) the spell's level/i.test(higher)) parts.push(`stat block at level ${slot}`);
  // Duration or other fixed steps ("increases by 48 hours"): a count of steps is still useful.
  if (!parts.length) {
    const m = /for (?:each|every) (?:spell )?slot level above (\d)/i.exec(higher);
    if (m && steps(m[1]) > 0) parts.push(`${steps(m[1])}× the higher-level benefit`);
  }
  return parts.length ? parts.join("; ") : null;
}
