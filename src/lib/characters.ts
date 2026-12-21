import "server-only";
import { ObjectId, type WithId } from "mongodb";
import { getDb } from "./db";
import { advanceCurrent, type CurrentSpells, type LevelUp } from "./character/advancement";
import type { PlayState } from "./character/play";
import type { Character, CharacterInput } from "./character/schema";

// Data access layer for characters. Every query is scoped to the owner's
// user id, so one user can never read or change another user's characters.

interface CharacterDoc extends CharacterInput {
  userId: string;
  level: number;
  play?: PlayState;
  portrait?: string;
  advancement?: LevelUp[];
  current?: CurrentSpells;
  createdAt: Date;
  updatedAt: Date;
}

const collection = () => getDb().collection<CharacterDoc>("characters");

function toCharacter(doc: WithId<CharacterDoc>): Character {
  const { _id, createdAt, updatedAt, ...rest } = doc;
  delete (rest as Partial<CharacterDoc>).userId; // never send the owner id to the page
  return { ...rest, id: _id.toHexString(), createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString() };
}

export async function listCharacters(userId: string): Promise<Character[]> {
  const docs = await collection().find({ userId }).sort({ updatedAt: -1 }).limit(200).toArray();
  return docs.map(toCharacter);
}

export async function getCharacter(userId: string, id: string): Promise<Character | null> {
  if (!ObjectId.isValid(id)) return null;
  const doc = await collection().findOne({ _id: new ObjectId(id), userId });
  return doc ? toCharacter(doc) : null;
}

export async function insertCharacter(userId: string, input: CharacterInput): Promise<string> {
  const now = new Date();
  const result = await collection().insertOne({ ...input, userId, level: 1, createdAt: now, updatedAt: now });
  return result.insertedId.toHexString();
}

/**
 * Replace a character's level 1 choices. Returns false if it doesn't exist or belongs to someone else.
 * `resetCurrent` drops spell lists changed during play, so edits to a level 1 character's spells show.
 */
export async function updateCharacter(userId: string, id: string, input: CharacterInput, resetCurrent = false): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const result = await collection().updateOne(
    { _id: new ObjectId(id), userId },
    { $set: { ...input, updatedAt: new Date() }, ...(resetCurrent ? { $unset: { current: "" } } : {}) },
  );
  return result.matchedCount === 1;
}

/**
 * Add a level. Only matches while the character is still at `fromLevel`, so a double click or a
 * replayed request can't add two levels. New cantrips and prepared spells are appended to lists
 * changed during play, if there are any.
 */
export async function pushLevel(userId: string, id: string, fromLevel: number, choice: LevelUp, primary: string, current?: CurrentSpells): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const set: Record<string, unknown> = { level: fromLevel + 1, updatedAt: new Date() };
  const next = advanceCurrent(current, choice, primary);
  for (const key of ["prepared", "cantrips", "weaponMasteries", "picks", "classes"] as const) if (next?.[key]) set[`current.${key}`] = next[key];
  const result = await collection().updateOne(
    { _id: new ObjectId(id), userId, level: fromLevel },
    { $push: { advancement: choice }, $set: set },
  );
  return result.matchedCount === 1;
}

/** Remove the last level gained. Spell lists changed during play go back to the built ones. */
export async function popLevel(userId: string, id: string, fromLevel: number): Promise<boolean> {
  if (!ObjectId.isValid(id) || fromLevel < 2) return false;
  const result = await collection().updateOne(
    { _id: new ObjectId(id), userId, level: fromLevel },
    { $pop: { advancement: 1 }, $set: { level: fromLevel - 1, updatedAt: new Date() }, $unset: { current: "", "play.prepare": "" } },
  );
  return result.matchedCount === 1;
}

/** Save play state (HP, conditions, spent resources). Doesn't touch updatedAt, which tracks edits to the build. */
export async function updatePlay(userId: string, id: string, play: PlayState): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const result = await collection().updateOne({ _id: new ObjectId(id), userId }, { $set: { play } });
  return result.matchedCount === 1;
}

/**
 * Save a changed prepared-spell list and close the window that allowed it. Only matches while that
 * window is still open in the stored play state, so a stale or replayed request changes nothing.
 */
export async function updatePreparedSpells(userId: string, id: string, prepared: string[], classId: string, primary: string, onlyClass = true): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  // A single-class character's window closes; a multiclass one closes for this class only.
  const path = classId === primary ? "current.prepared" : `current.classes.${classId}.prepared`;
  const result = await collection().updateOne(
    { _id: new ObjectId(id), userId, "play.prepare": { $exists: true }, "play.prepareDone": { $ne: classId } },
    onlyClass
      ? { $set: { [path]: prepared, updatedAt: new Date() }, $unset: { "play.prepare": "" } }
      : { $set: { [path]: prepared, updatedAt: new Date() }, $addToSet: { "play.prepareDone": classId } },
  );
  return result.matchedCount === 1;
}

/** Save a swapped cantrip list (Wizard, after a Long Rest) while the rest's window is open. */
export async function updateCurrentCantrips(userId: string, id: string, cantrips: string[], classId: string, primary: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const result = await collection().updateOne(
    { _id: new ObjectId(id), userId, "play.prepare": "longRest" },
    { $set: { [classId === primary ? "current.cantrips" : `current.classes.${classId}.cantrips`]: cantrips, updatedAt: new Date() } },
  );
  return result.matchedCount === 1;
}

/**
 * Save choices changed after a rest (Weapon Mastery, Aspect of the Wilds, a land), only while the rest's
 * window is open. `done` keys are remembered so a one-change rule can't be repeated before the next rest.
 */
export async function updateRestChoices(
  userId: string,
  id: string,
  change: { weaponMasteries?: string[]; picks?: Record<string, string[]>; spellMastery?: string[]; speciesCantrip?: string },
  done: string[],
): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const set: Record<string, unknown> = { updatedAt: new Date() };
  if (change.weaponMasteries) set["current.weaponMasteries"] = change.weaponMasteries;
  if (change.spellMastery) set["current.spellMastery"] = change.spellMastery;
  if (change.speciesCantrip) set["current.speciesCantrip"] = change.speciesCantrip;
  for (const [key, picks] of Object.entries(change.picks ?? {})) set[`current.picks.${key}`] = picks;
  const result = await collection().updateOne(
    { _id: new ObjectId(id), userId, "play.rest": { $exists: true }, ...(done.length ? { "play.restChanged": { $nin: done } } : {}) },
    { $set: set, ...(done.length ? { $addToSet: { "play.restChanged": { $each: done } } } : {}) },
  );
  return result.matchedCount === 1;
}

/** Fill in class-choice picks that were owed (checked by the caller); only matches while the old picks are unchanged. */
export async function fillChoicePicks(userId: string, id: string, choiceId: string, picks: string[], overridden: boolean, before: string[]): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const key = `current.picks.${choiceId}`;
  const result = await collection().updateOne(
    { _id: new ObjectId(id), userId, [key]: overridden ? before : { $exists: false } },
    { $set: { [key]: picks, updatedAt: new Date() } },
  );
  return result.matchedCount === 1;
}

/**
 * Pay for copying spells (Wizard): add them to the spellbook or the backup book and take the coins.
 * Only matches while the coins on hand are still `gold` (absent: never set), so two clicks can't pay once.
 */
export async function copySpells(userId: string, id: string, into: "spellbook" | "backupBook", spellIds: string[], gold: number, goldSet: boolean, cost: number): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const result = await collection().updateOne(
    { _id: new ObjectId(id), userId, "play.gold": goldSet ? gold : { $exists: false } },
    { $addToSet: { [`current.${into}`]: { $each: spellIds } }, $set: { "play.gold": Math.round((gold - cost) * 100) / 100, updatedAt: new Date() } },
  );
  return result.matchedCount === 1;
}

/** Set or clear (null) a character's portrait. */
export async function updatePortrait(userId: string, id: string, portrait: string | null): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const filter = { _id: new ObjectId(id), userId };
  const result = portrait ? await collection().updateOne(filter, { $set: { portrait } }) : await collection().updateOne(filter, { $unset: { portrait: "" } });
  return result.matchedCount === 1;
}

export async function removeCharacter(userId: string, id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const result = await collection().deleteOne({ _id: new ObjectId(id), userId });
  return result.deletedCount === 1;
}
