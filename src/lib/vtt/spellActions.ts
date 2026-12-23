// A character's leveled damage spells as things to roll at the table: the attack or save, and the
// damage at the slot level the spell was last cast with.
import type { PlayState } from "../character/play";
import type { DerivedStats } from "../character/rules";
import { getSpell } from "../rules/spells";
import { damageAt, LEVELED_DAMAGE, type SpellHit } from "../rules/spellDamage";
import type { Ability } from "../rules/types";
import type { TableSpell } from "./spells";

export interface SpellAction {
  /** "Witch Bolt", "Chromatic Orb (Fire)", "Witch Bolt (later turns)". */
  name: string;
  /** The spell's own name. */
  spell: string;
  range: string;
  hit: SpellHit;
  bonus?: number;
  save?: { ability: Ability; dc: number; half: boolean };
  /** "2d12 Lightning" or "8d6 Fire + 1d6 Radiant". */
  damage: string;
  /** Used on a later turn (not as part of casting it): what it takes. */
  later?: "action" | "bonus" | "free";
  /** That later use needs Concentration on the spell. */
  concentration: boolean;
  /** The slot level the damage is worked out for. */
  slotLevel: number;
  note?: string;
}

type Casting = Pick<DerivedStats, "spellcasting" | "otherCasting" | "spell" | "modifiers">;

/** The DC and attack a spell from `source` uses: its class, else the species or feat, else the first. */
function castingFor(s: Casting, source: string): { ability: Ability; saveDc: number; attack: number } | undefined {
  return s.spellcasting.find((c) => c.name === source) ?? s.otherCasting.find((o) => o.label === source || source.startsWith(o.label)) ?? s.spell ?? s.otherCasting[0];
}

/** The base spell of an action name: "Chromatic Orb (Fire)" is Chromatic Orb. */
export const spellOfAction = (name: string) => name.replace(/ \([^)]*\)$/, "");

export function spellActions(spells: TableSpell[], s: Casting, play: Pick<PlayState, "lastCast">): SpellAction[] {
  const out: SpellAction[] = [];
  for (const k of spells) {
    const sp = getSpell(k.id);
    const list = LEVELED_DAMAGE[k.id];
    if (!sp || !list || sp.level === 0) continue;
    const casting = castingFor(s, k.source);
    if (!casting) continue;
    const slotLevel = play.lastCast?.spell === sp.name ? Math.max(sp.level, play.lastCast.level) : sp.level;
    const mod = s.modifiers[casting.ability];
    for (const d of list) {
      for (const type of d.types ?? [undefined]) {
        const tag = [type, d.label].filter(Boolean).join(", ");
        out.push({
          name: tag ? `${sp.name} (${tag})` : sp.name,
          spell: sp.name,
          range: sp.range,
          hit: d.hit,
          ...(d.hit === "melee" || d.hit === "ranged" ? { bonus: casting.attack } : {}),
          ...(typeof d.hit === "object" ? { save: { ability: d.hit.save, dc: casting.saveDc, half: d.hit.half } } : {}),
          damage: damageAt(d, sp.level, slotLevel, mod, type),
          ...(d.later ? { later: d.later } : {}),
          concentration: sp.concentration,
          slotLevel,
          ...(d.note ? { note: d.note } : {}),
        });
      }
    }
  }
  return out;
}
