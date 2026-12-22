// Dice expressions for the table: "1d20+5", "2d6 + 1d4 - 1", "4d6kh3", "d20 adv".
// Pure: the random source is passed in, so the server rolls (players can't fake a roll) and tests are exact.

export type Rng = (sides: number) => number;

export interface DiceTerm {
  /** "2d6", "4d6kh3" or a number such as "5". */
  label: string;
  sign: 1 | -1;
  sides?: number;
  rolls: number[];
  /** Which rolls count (keep highest/lowest); all of them without kh/kl. */
  kept: boolean[];
  value: number;
}

export interface RollResult {
  expr: string;
  terms: DiceTerm[];
  total: number;
  /** "advantage" or "disadvantage" when the expression asked for it on a d20. */
  mode?: "advantage" | "disadvantage";
  /** A single d20 that came up 20 or 1 (after Advantage/Disadvantage). */
  natural?: 20 | 1;
}

export const MAX_DICE = 100;
export const MAX_SIDES = 1000;
const MAX_TERMS = 12;

const TERM = /^(\d*)d(\d+)(?:(kh|kl)(\d+))?$/;

/** Parse and roll. Returns an error message for anything that isn't a valid expression. */
export function rollExpression(input: string, rng: Rng): RollResult | { error: string } {
  let text = input.toLowerCase().replace(/\s+/g, " ").trim();
  if (!text) return { error: "Type dice to roll, such as 1d20+3." };
  if (text.length > 80) return { error: "That expression is too long." };

  // "adv"/"dis" turn the first d20 into 2d20 keep highest/lowest.
  let mode: RollResult["mode"];
  const modeMatch = text.match(/\s*\b(adv|advantage|dis|disadvantage)\b\s*/);
  if (modeMatch) {
    mode = modeMatch[1].startsWith("adv") ? "advantage" : "disadvantage";
    text = text.replace(modeMatch[0], " ").trim();
  }
  const compact = text.replace(/\s+/g, "");
  if (!/^[+-]?[0-9dkhl]+([+-][0-9dkhl]+)*$/.test(compact)) return { error: `"${input.trim()}" isn't a dice expression. Try 2d6+3.` };

  const parts = compact.match(/[+-]?[^+-]+/g) ?? [];
  if (parts.length > MAX_TERMS) return { error: `Up to ${MAX_TERMS} parts per roll.` };
  let usedMode = false;
  let diceCount = 0;
  const terms: DiceTerm[] = [];
  for (const raw of parts) {
    const sign: 1 | -1 = raw.startsWith("-") ? -1 : 1;
    let body = raw.replace(/^[+-]/, "");
    if (/^\d+$/.test(body)) {
      const n = Number(body);
      if (n > 10000) return { error: "Numbers up to 10000." };
      terms.push({ label: body, sign, rolls: [], kept: [], value: sign * n });
      continue;
    }
    if (mode && !usedMode && /^1?d20$/.test(body)) {
      body = mode === "advantage" ? "2d20kh1" : "2d20kl1";
      usedMode = true;
    }
    const m = body.match(TERM);
    if (!m) return { error: `"${body}" isn't a dice term. Try 1d8 or 4d6kh3.` };
    const count = m[1] ? Number(m[1]) : 1;
    const sides = Number(m[2]);
    if (count < 1 || count > MAX_DICE) return { error: `Roll between 1 and ${MAX_DICE} dice at a time.` };
    if (sides < 2 || sides > MAX_SIDES) return { error: `Dice need between 2 and ${MAX_SIDES} sides.` };
    diceCount += count;
    if (diceCount > MAX_DICE) return { error: `Up to ${MAX_DICE} dice per roll.` };
    const keep = m[3] ? Number(m[4]) : count;
    if (keep < 1 || keep > count) return { error: `Keep between 1 and ${count} of ${count}d${sides}.` };

    const rolls = Array.from({ length: count }, () => rng(sides));
    const order = rolls.map((v, i) => ({ v, i })).sort((a, b) => (m[3] === "kl" ? a.v - b.v : b.v - a.v) || a.i - b.i);
    const keptIdx = new Set(order.slice(0, keep).map((o) => o.i));
    const kept = rolls.map((_, i) => keptIdx.has(i));
    const sum = rolls.reduce((n, v, i) => n + (kept[i] ? v : 0), 0);
    const label = body === "2d20kh1" && usedMode ? "d20 (Advantage)" : body === "2d20kl1" && usedMode ? "d20 (Disadvantage)" : body;
    terms.push({ label, sign, sides, rolls, kept, value: sign * sum });
  }
  if (mode && !usedMode) return { error: "Advantage and Disadvantage need a d20 in the roll." };

  const total = terms.reduce((n, t) => n + t.value, 0);
  const d20s = terms.filter((t) => t.sides === 20 && t.kept.filter(Boolean).length === 1);
  const nat = d20s.length === 1 ? d20s[0].rolls[d20s[0].kept.indexOf(true)] : undefined;
  return {
    expr: (mode ? `${text} ${mode === "advantage" ? "adv" : "dis"}` : text).replace(/\s+/g, " "),
    terms,
    total,
    ...(mode ? { mode } : {}),
    ...(nat === 20 || nat === 1 ? { natural: nat } : {}),
  };
}

/** "[14, 3] + 5" style breakdown of each part, dropped dice in parentheses. */
export function describeRoll(r: RollResult): string {
  return r.terms
    .map((t, i) => {
      const op = t.sign < 0 ? "− " : i ? "+ " : "";
      if (!t.sides) return `${op}${t.label}`;
      return `${op}${t.label} [${t.rolls.map((v, j) => (t.kept[j] ? String(v) : `(${v})`)).join(", ")}]`;
    })
    .join(" ");
}
