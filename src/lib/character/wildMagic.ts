// Wild Magic Sorcery (2024 Player's Handbook, the user's copy), in our own words. The surge table's text
// isn't reproduced: a roll names the row (each row covers four numbers, 01–04 to 97–00) to read in the book.
// Pure functions.

/** A d100 roll (1–100) as its table row, e.g. 7 → "05–08", 100 → "97–00". */
export function surgeRow(d100: number): string {
  const row = Math.min(25, Math.max(1, Math.ceil(d100 / 4)));
  const pad = (n: number) => String(n % 100).padStart(2, "0");
  return `${pad(row * 4 - 3)}–${pad(row * 4)}`;
}

export interface SurgeResult {
  /** The d20 check (absent when the surge was automatic). */
  d20?: number;
  /** Why the table was rolled: a 20 on the d20, or Tides of Chaos had been used. */
  cause?: "twenty" | "tides";
  /** d100 rolls: one, or two with Controlled Chaos (use either). */
  d100: number[];
}

/**
 * After casting a Sorcerer spell with a spell slot: with Tides of Chaos spent, the surge is automatic (and
 * Tides of Chaos comes back); otherwise roll a d20 and surge on a 20. Controlled Chaos (level 14) rolls the
 * table twice. `roll(n)` returns 1..n.
 */
export function rollSurge(roll: (sides: number) => number, opts: { tidesSpent: boolean; controlled: boolean }): SurgeResult {
  const table = () => (opts.controlled ? [roll(100), roll(100)] : [roll(100)]);
  if (opts.tidesSpent) return { cause: "tides", d100: table() };
  const d20 = roll(20);
  return d20 === 20 ? { d20, cause: "twenty", d100: table() } : { d20, d100: [] };
}
