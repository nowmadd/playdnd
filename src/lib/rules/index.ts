import { BACKGROUNDS, FEATS } from "./backgrounds";
import { CLASSES } from "./classes";
import { SPECIES } from "./species";

export * from "./types";
export * from "./abilities";
export { BACKGROUNDS, FEATS, MAGIC_INITIATE_LIST } from "./backgrounds";
export { CLASSES } from "./classes";
export { SPECIES } from "./species";

function byId<T extends { id: string }>(list: T[]) {
  return (id: string | undefined): T | undefined => list.find((x) => x.id === id);
}

export const getClass = byId(CLASSES);
export const getSpecies = byId(SPECIES);
export const getBackground = byId(BACKGROUNDS);
export const getFeat = byId(FEATS);

export const SRD_ATTRIBUTION =
  "This work includes material from the System Reference Document 5.2 (\u201cSRD 5.2\u201d) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.";
