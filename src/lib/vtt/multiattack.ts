// A monster's Multiattack, read from its stat block text: which attacks it makes on its turn, so the
// table can roll the whole set at once. "The owlbear makes two Rend attacks" is two Rend attacks;
// "makes three attacks, using Shortsword or Light Crossbow in any combination" is three attacks,
// each one either; "or it makes three Poison Ray attacks" is another way to use it. What it also
// does that isn't an attack roll ("and uses Constrict") is kept as text: those are rolled with the
// monster's saving throw effects.

/** One way to make the Multiattack. */
export interface MultiWay {
  /** How the stat block words it: "Two Claw attacks and one Snake Hair attack". */
  label: string;
  /** Each attack in order, as the attacks it can be (full names from the stat block's rolls). */
  steps: string[][];
  /** The number of attacks is up to the DM (a Hydra's heads); `steps` holds one of them. */
  perHead?: boolean;
  /** Not attacks: what it also uses ("Constrict", "Antennae twice"). */
  uses: string[];
}

export interface Multiattack {
  ways: MultiWay[];
  /** "It can replace one attack with a Tail attack": these may stand in for up to `max` attacks. */
  swap?: { attacks: string[]; max: number };
  /** The rest of the text (replacing an attack with Spellcasting, a breath weapon). */
  notes: string[];
}

const COUNTS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const bare = (name: string) => name.replace(/\s*\(.*\)\s*$/, "").trim().toLowerCase();
const sentenceCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Read a Multiattack. Undefined when the text names an attack the stat block has no roll for. */
export function parseMultiattack(text: string, attackNames: string[]): Multiattack | undefined {
  const find = (name: string) => attackNames.find((a) => bare(a) === name.trim().toLowerCase());
  const sentences = text.split(/(?<=\.)\s+/).map((s) => s.trim()).filter(Boolean);
  const main = sentences.shift()?.replace(/\.$/, "") ?? "";
  const verb = main.search(/\b(makes|uses)\b/);
  if (verb < 0) return undefined;
  // "makes two Slam attacks, or it makes three Slam attacks if it used Hasten" → two ways.
  const alternatives = main.slice(verb).split(/,?\s+or\s+(?:it\s+)?(?=makes\b|uses\b)/);
  const ways: MultiWay[] = [];
  for (const alt of alternatives) {
    const way = readWay(alt, find);
    if (!way) return undefined;
    ways.push(way);
  }
  if (!ways.some((w) => w.steps.length)) return undefined;

  let swap: Multiattack["swap"];
  const notes: string[] = [];
  for (const s of sentences) {
    const m = s.match(/^It can replace (one|two|any) attacks? with an? (.+?) attack\.$/i);
    const name = m && !/\buse of\b/i.test(m[2]) ? find(m[2]) : undefined;
    if (m && name) swap = { attacks: [name], max: m[1].toLowerCase() === "any" ? 99 : COUNTS[m[1].toLowerCase()] };
    else notes.push(s);
  }
  return { ways, ...(swap ? { swap } : {}), notes };
}

function readWay(alt: string, find: (name: string) => string | undefined): MultiWay | undefined {
  // "N attacks, using A, B, or C in any combination" reads as "N A or B or C attacks".
  let text = alt.replace(/\b(\w+) (?:other )?attacks, using (.+?) in any combination/g, (_, n: string, list: string) => `${n} ${list.split(/,\s*(?:or\s+|and\s+)?|\s+(?:or|and)\s+/).filter(Boolean).join(" or ")} attacks`);
  let condition = "";
  text = text.replace(/\s+if (it used .+|available)$/i, (m) => ((condition = m.trim()), ""));
  const label = sentenceCase(alt.replace(/^makes\s+/, "").trim());
  const steps: string[][] = [];
  const uses: string[] = [];
  let perHead = false;
  // Split into "makes …" and "uses …" parts: "makes two Tentacle attacks, uses Reel, and makes two Bite attacks".
  const parts = text.split(/,?\s*(?:and\s+)?(?:it\s+)?(?:can\s+)?(?=\b(?:makes|uses|use)\b)/).map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    const m = part.match(/^(makes|uses|use)\s+(.*?)[,\s]*$/);
    if (!m) return undefined;
    const [, v, rest] = m;
    if (v !== "makes") {
      uses.push(rest.replace(/^either\s+/, "").replace(/\s+if available$/i, ""));
      continue;
    }
    const heads = rest.match(/^as many (.+?) attacks as it has heads$/);
    if (heads) {
      const name = find(heads[1]);
      if (!name) return undefined;
      steps.push([name]);
      perHead = true;
      continue;
    }
    for (const item of rest.split(/,\s*(?:and\s+)?|\s+and\s+/).filter(Boolean)) {
      const im = item.match(/^(\w+)\s+(.+?)\s+attacks?$/);
      const n = im && COUNTS[im[1].toLowerCase()];
      if (!im || !n) return undefined;
      const names = im[2].split(/\s+or\s+/).map(find);
      if (names.some((x) => !x)) return undefined;
      for (let i = 0; i < n; i++) steps.push(names as string[]);
    }
  }
  return { label: condition ? label : label.replace(/\s+if available$/i, ""), steps, ...(perHead ? { perHead } : {}), uses };
}

/** The attacks a way comes to with the choices made: one pick per step (a step's first attack if not picked). */
export function multiattackPlan(m: Multiattack, way: number, picks: (string | undefined)[], heads = 1): { attacks: string[] } | { error: string } {
  const w = m.ways[way];
  if (!w) return { error: "Pick how it makes its Multiattack." };
  const steps = w.perHead ? Array.from({ length: Math.max(1, Math.min(heads, 12)) }, () => w.steps[0]) : w.steps;
  const swaps = m.swap?.attacks ?? [];
  const attacks: string[] = [];
  let swapped = 0;
  for (const [i, options] of steps.entries()) {
    const pick = picks[i] ?? options[0];
    if (options.includes(pick)) attacks.push(pick);
    else if (swaps.includes(pick)) {
      swapped++;
      attacks.push(pick);
    } else return { error: `${pick} isn't one of the attacks it can make there.` };
  }
  if (m.swap && swapped > m.swap.max) return { error: `It can replace only ${m.swap.max === 1 ? "one attack" : `${m.swap.max} attacks`} with ${m.swap.attacks.join(" or ")}.` };
  return { attacks };
}
