// The full rules of a spell: what the short summary in spells.ts leaves out. The text is large, so it's
// loaded the first time a spell is opened.

/** A paragraph (a leading "**Name.**" is a run-in heading), or a table whose first row is its header. */
export type SpellBlock = string | { title?: string; rows: string[][] };

export interface SpellDetails {
  /** The full casting time, when it has a trigger ("Reaction, which you take when…"). */
  castingTime?: string;
  /** The Material component, with its cost and whether it's consumed. */
  material?: string;
  text: SpellBlock[];
  /** What a higher-level slot does (for a cantrip: how it grows with character level). */
  higher?: string;
}

/** Every spell's details by id, and which ones are the SRD's own text. */
export async function loadSpellDetails(): Promise<{ details: Record<string, SpellDetails>; fromSrd: (id: string) => boolean }> {
  const [{ SRD_SPELL_DETAILS }, { PHB_SPELL_DETAILS }] = await Promise.all([import("./spellDetailsSrd"), import("./spellDetailsPhb")]);
  return { details: { ...PHB_SPELL_DETAILS, ...SRD_SPELL_DETAILS }, fromSrd: (id) => id in SRD_SPELL_DETAILS };
}
