// The spells a character can cast at the table: the same lists the sheet's Spells page shows,
// without the Wizard's unprepared spellbook spells.
import type { EffectiveInput } from "../character/advancement";
import { alwaysPrepared, castingFor, castingKey } from "../character/prepare";
import { classesAt, magicInitiateSources, speciesSpells } from "../character/rules";
import { getClass, getSpell } from "../rules";

export interface TableSpell {
  id: string;
  /** Where it comes from ("Cleric", "Tiefling", "Magic Initiate (Arcane)"). */
  source: string;
  note?: string;
}

export function castableSpells(input: EffectiveInput, level: number, featureSpells: { title: string; spells: string[]; note: string }[] = []): TableSpell[] {
  const out: TableSpell[] = [];
  const seen = new Set<string>();
  const add = (id: string, source: string, note?: string) => {
    if (seen.has(id) || !getSpell(id)) return;
    seen.add(id);
    out.push({ id, source, ...(note ? { note } : {}) });
  };
  for (const c of classesAt(input, level)) {
    if (!castingFor(castingKey(c.view))) continue;
    const name = getClass(c.view.classId)?.name ?? c.view.classId;
    const picks = c.view.spells ?? { cantrips: [], prepared: [] };
    for (const id of picks.cantrips) add(id, name);
    for (const id of alwaysPrepared(c.view, c.level)) add(id, name, "always prepared");
    for (const id of picks.prepared) add(id, name);
  }
  const species = speciesSpells(input);
  if (species) for (const s of species.spells) if (s.fromLevel <= level) add(s.id, species.label, s.note);
  for (const g of featureSpells) for (const id of g.spells) add(id, g.title, g.note);
  for (const src of magicInitiateSources(input)) {
    const pick = input.magicInitiate?.[src.key];
    if (pick) for (const id of [...pick.cantrips, ...(pick.spell ? [pick.spell] : [])]) add(id, `Magic Initiate (${src.list})`);
  }
  if (input.tomeSpells) for (const id of [...input.tomeSpells.cantrips, ...input.tomeSpells.rituals]) add(id, "Book of Shadows");
  return out.sort((a, b) => getSpell(a.id)!.level - getSpell(b.id)!.level || getSpell(a.id)!.name.localeCompare(getSpell(b.id)!.name));
}
