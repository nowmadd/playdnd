// Dice for the modes where the app doesn't resolve attacks (By hand, Map and turns only): an attack or
// spell button rolls its dice into the chat for everyone to see, and people apply the result.

export type RollChoice = "advantage" | "disadvantage" | undefined;

/** One roll to post: the dice expression and its chat label. */
export interface ChatRoll {
  text: string;
  label: string;
}

/** "2d6+3 Slashing + 1d6 Fire" → "2d6+3+1d6", types "Slashing + Fire". A critical hit doubles the dice, not the flat part. */
export function damageDice(damage: string, crit = false): { dice: string; types: string } | undefined {
  const parts = damage
    .split(/\s+\+\s+/)
    .map((p) => p.trim().match(/^(\d+(?:d\d+)?(?:[+-]\d+(?:d\d+)?)*)\s*(.*)$/))
    .filter((m): m is RegExpMatchArray => !!m);
  if (!parts.length) return undefined;
  const dice = parts
    .map((m) => (crit ? m[1].replace(/(\d+)d(\d+)/g, (_, n: string, s: string) => `${Number(n) * 2}d${s}`) : m[1]))
    .join("+")
    .replace(/\+-/g, "-");
  const types = [...new Set(parts.map((m) => m[2].trim()).filter(Boolean))].join(" + ");
  return { dice, types };
}

const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
const cut = (s: string) => (s.length > 60 ? `${s.slice(0, 59)}…` : s);

/** An attack's rolls: the d20 to hit, then the damage (doubled dice on a critical hit). */
export function attackRolls(who: string, name: string, bonus: number, damage: string, choice?: RollChoice, crit = false): ChatRoll[] {
  const d = damageDice(damage, crit);
  const mode = choice === "advantage" ? " adv" : choice === "disadvantage" ? " dis" : "";
  return [
    ...(crit ? [] : [{ text: `1d20${sign(bonus)}${mode}`, label: cut(`${who}: ${name} to hit`) }]),
    ...(d ? [{ text: d.dice, label: cut(`${who}: ${name} ${crit ? "critical " : ""}damage${d.types ? ` (${d.types})` : ""}`) }] : []),
  ];
}

/** An effect with a save (or none): its damage, labelled with the save the targets make. */
export function effectRolls(who: string, name: string, damage: string, save?: { dc: number; ability: string; half?: boolean }): ChatRoll[] {
  const d = damageDice(damage);
  if (!d) return [];
  const how = save ? `DC ${save.dc} ${save.ability.toUpperCase()}${save.half ? ", half on save" : ""}` : d.types;
  return [{ text: d.dice, label: cut(`${who}: ${name} damage${how ? ` (${how})` : ""}`) }];
}
