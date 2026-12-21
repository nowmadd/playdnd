import { BACKGROUNDS, FEATS } from "./backgrounds";
import { CLASSES } from "./classes";
import { SPECIES } from "./species";
import { LEVEL_FEATS } from "./levelFeats";

export * from "./types";
export * from "./abilities";
export { BACKGROUNDS, FEATS, MAGIC_INITIATE_LISTS } from "./backgrounds";
export * from "./classOptions";
export { SPELLS, getSpell, spellsFor, type Spell } from "./spells";
export * from "./weapons";
export * from "./equipment";
export * from "./gear";
export * from "./progression";
export * from "./conditions";
export * from "./spellAttacks";
export { CLASSES } from "./classes";
export { SPECIES } from "./species";
export * from "./levelFeats";
export * from "./classFeatures";
export * from "./creatures";

function byId<T extends { id: string }>(list: T[]) {
  return (id: string | undefined): T | undefined => list.find((x) => x.id === id);
}

export const getClass = byId(CLASSES);
export const getSpecies = byId(SPECIES);
export const getBackground = byId(BACKGROUNDS);
/** Any feat: Origin, General, Fighting Style or Epic Boon. */
export const getFeat = byId([...FEATS, ...LEVEL_FEATS]);

export const SRD_ATTRIBUTION =
  "This work includes material from the System Reference Document 5.2 (\u201cSRD 5.2\u201d) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.";
