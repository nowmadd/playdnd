import "server-only";
import { ObjectId, type WithId } from "mongodb";
import { getDb } from "./db";
import { advanceCurrent, type CurrentSpells, type LevelUp } from "./character/advancement";
import type { PlayState } from "./character/play";
import type { Character, CharacterInput } from "./character/schema";
import type { BuildGoal } from "./character/startLevel";
import { notifyCharacterTables } from "./realtime";

// Data access layer for characters. Every query is scoped to the owner's
// user id, so one user can never read or change another user's characters.

interface CharacterDoc extends CharacterInput {
  userId: string;
  level: number;
  play?: PlayState;
  playRev?: number;
  portrait?: string;
  advancement?: LevelUp[];
  current?: CurrentSpells;
  /** Being built to a higher starting level: gone once it gets there. */
  build?: BuildGoal;
  createdAt: Date;
  updatedAt: Date;
}

const collection = () => getDb().collection<CharacterDoc>("characters");

/**
 * Play state with no null or undefined fields. MongoDB stores a field set to undefined as null, which
 * the play-state schema (optional, not nullable) would refuse on the next save.
 */
export function cleanPlay<T>(value: T): T {
  if (Array.isArray(value)) return value.filter((v) => v !== null && v !== undefined).map(cleanPlay) as T;
  if (!value || typeof value !== "object" || value instanceof Date) return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) if (v !== null && v !== undefined) out[k] = cleanPlay(v);
  return out as T;
}

function toCharacter(doc: WithId<CharacterDoc>): Character {
  const { _id, createdAt, updatedAt, ...rest } = doc;
  delete (rest as Partial<CharacterDoc>).userId; // never send the owner id to the page
  return { ...rest, ...(rest.play ? { play: cleanPlay(rest.play) } : {}), id: _id.toHexString(), createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString() };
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

export async function insertCharacter(userId: string, input: CharacterInput, build?: BuildGoal): Promise<string> {
  const now = new Date();
  const result = await collection().insertOne({ ...input, userId, level: 1, ...(build ? { build } : {}), createdAt: now, updatedAt: now });
  return result.insertedId.toHexString();
}

/** The character reached its starting level: stop guiding it there. */
export async function clearBuild(userId: string, id: string): Promise<boolean> {
  notifyCharacterTables(id);
  if (!ObjectId.isValid(id)) return false;
  return (await collection().updateOne({ _id: new ObjectId(id), userId }, { $unset: { build: "" } })).matchedCount === 1;
}

/**
 * Replace a character's level 1 choices. Returns false if it doesn't exist or belongs to someone else.
 * `resetCurrent` drops spell lists changed during play, so edits to a level 1 character's spells show.
 */
export async function updateCharacter(userId: string, id: string, input: CharacterInput, resetCurrent = false): Promise<boolean> {
  notifyCharacterTables(id);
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
  notifyCharacterTables(id);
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
  notifyCharacterTables(id);
  if (!ObjectId.isValid(id) || fromLevel < 2) return false;
  const result = await collection().updateOne(
    { _id: new ObjectId(id), userId, level: fromLevel },
    { $pop: { advancement: 1 }, $set: { level: fromLevel - 1, updatedAt: new Date() }, $unset: { current: "", "play.prepare": "" }, $inc: { playRev: 1 } },
  );
  return result.matchedCount === 1;
}

/**
 * Save play state (HP, conditions, spent resources). Doesn't touch updatedAt, which tracks edits to the build.
 * With `baseRev`, only saves over that revision (0: never saved with one), so a sheet that missed a change
 * made elsewhere (damage from the DM's table) can't overwrite it.
 */
export async function updatePlay(userId: string, id: string, play: PlayState, baseRev?: number): Promise<boolean> {
  notifyCharacterTables(id);
  return (await savePlayAt(userId, id, play, baseRev)) !== null;
}

/** Like updatePlay; returns the new revision, or null if the character is gone or the revision moved on. */
export async function savePlayAt(userId: string, id: string, play: PlayState, baseRev?: number): Promise<number | null> {
  notifyCharacterTables(id);
  if (!ObjectId.isValid(id)) return null;
  const rev = baseRev === undefined ? {} : baseRev === 0 ? { $or: [{ playRev: { $exists: false } }, { playRev: 0 }] } : { playRev: baseRev };
  const after = await collection().findOneAndUpdate(
    { _id: new ObjectId(id), userId, ...rev },
    { $set: { play: cleanPlay(play) }, $inc: { playRev: 1 } },
    { returnDocument: "after", projection: { playRev: 1 } },
  );
  return after ? (after.playRev ?? 1) : null;
}

/** The saved play state and its revision, for the owner. */
export async function getPlayState(userId: string, id: string): Promise<{ play?: PlayState; rev: number } | null> {
  if (!ObjectId.isValid(id)) return null;
  const doc = await collection().findOne({ _id: new ObjectId(id), userId }, { projection: { play: 1, playRev: 1 } });
  return doc ? { play: doc.play && cleanPlay(doc.play), rev: doc.playRev ?? 0 } : null;
}

/**
 * Change a character's play state from the table (the DM applying damage). `change` gets the latest
 * state and the character; it's tried again if the player saved in between. Null if it never stuck.
 */
export async function modifyPlay(ownerId: string, id: string, change: (play: PlayState | undefined, character: Character) => PlayState | null, tries = 4): Promise<PlayState | null> {
  notifyCharacterTables(id);
  if (!ObjectId.isValid(id)) return null;
  for (let i = 0; i < tries; i++) {
    const doc = await collection().findOne({ _id: new ObjectId(id), userId: ownerId });
    if (!doc) return null;
    const next = change(doc.play && cleanPlay(doc.play), toCharacter(doc));
    if (!next) return null;
    if ((await savePlayAt(ownerId, id, next, doc.playRev ?? 0)) !== null) return next;
  }
  return null;
}

/**
 * Save a changed prepared-spell list and close the window that allowed it. Only matches while that
 * window is still open in the stored play state, so a stale or replayed request changes nothing.
 */
export async function updatePreparedSpells(userId: string, id: string, prepared: string[], classId: string, primary: string, onlyClass = true): Promise<boolean> {
  notifyCharacterTables(id);
  if (!ObjectId.isValid(id)) return false;
  // A single-class character's window closes; a multiclass one closes for this class only.
  const path = classId === primary ? "current.prepared" : `current.classes.${classId}.prepared`;
  const result = await collection().updateOne(
    { _id: new ObjectId(id), userId, "play.prepare": { $exists: true }, "play.prepareDone": { $ne: classId } },
    onlyClass
      ? { $set: { [path]: prepared, updatedAt: new Date() }, $unset: { "play.prepare": "" }, $inc: { playRev: 1 } }
      : { $set: { [path]: prepared, updatedAt: new Date() }, $addToSet: { "play.prepareDone": classId }, $inc: { playRev: 1 } },
  );
  return result.matchedCount === 1;
}

/** Save a swapped cantrip list (Wizard, after a Long Rest) while the rest's window is open. */
export async function updateCurrentCantrips(userId: string, id: string, cantrips: string[], classId: string, primary: string): Promise<boolean> {
  notifyCharacterTables(id);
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
  notifyCharacterTables(id);
  if (!ObjectId.isValid(id)) return false;
  const set: Record<string, unknown> = { updatedAt: new Date() };
  if (change.weaponMasteries) set["current.weaponMasteries"] = change.weaponMasteries;
  if (change.spellMastery) set["current.spellMastery"] = change.spellMastery;
  if (change.speciesCantrip) set["current.speciesCantrip"] = change.speciesCantrip;
  for (const [key, picks] of Object.entries(change.picks ?? {})) set[`current.picks.${key}`] = picks;
  const result = await collection().updateOne(
    { _id: new ObjectId(id), userId, "play.rest": { $exists: true }, ...(done.length ? { "play.restChanged": { $nin: done } } : {}) },
    { $set: set, ...(done.length ? { $addToSet: { "play.restChanged": { $each: done } }, $inc: { playRev: 1 } } : {}) },
  );
  return result.matchedCount === 1;
}

/** Fill in class-choice picks that were owed (checked by the caller); only matches while the old picks are unchanged. */
export async function fillChoicePicks(userId: string, id: string, choiceId: string, picks: string[], overridden: boolean, before: string[]): Promise<boolean> {
  notifyCharacterTables(id);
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
  notifyCharacterTables(id);
  if (!ObjectId.isValid(id)) return false;
  const result = await collection().updateOne(
    { _id: new ObjectId(id), userId, "play.gold": goldSet ? gold : { $exists: false } },
    { $addToSet: { [`current.${into}`]: { $each: spellIds } }, $set: { "play.gold": Math.round((gold - cost) * 100) / 100, updatedAt: new Date() }, $inc: { playRev: 1 } },
  );
  return result.matchedCount === 1;
}

/** A character's portrait, for its token at a table (the caller checks the viewer is at that table). */
export async function getPortrait(id: string): Promise<string | null> {
  const _id = ObjectId.isValid(id) ? new ObjectId(id) : null;
  if (!_id) return null;
  return (await collection().findOne({ _id }, { projection: { portrait: 1 } }))?.portrait ?? null;
}

/** Set or clear (null) a character's portrait. */
export async function updatePortrait(userId: string, id: string, portrait: string | null): Promise<boolean> {
  notifyCharacterTables(id);
  if (!ObjectId.isValid(id)) return false;
  const filter = { _id: new ObjectId(id), userId };
  const result = portrait ? await collection().updateOne(filter, { $set: { portrait } }) : await collection().updateOne(filter, { $unset: { portrait: "" } });
  return result.matchedCount === 1;
}

export async function removeCharacter(userId: string, id: string): Promise<boolean> {
  notifyCharacterTables(id);
  if (!ObjectId.isValid(id)) return false;
  const result = await collection().deleteOne({ _id: new ObjectId(id), userId });
  return result.deletedCount === 1;
}

/**
 * Characters brought to a campaign table. Each pair must match the owner, so a member can only
 * bring their own character. The caller checks the viewer belongs to the campaign.
 */
export async function getTableCharacters(pairs: { userId: string; characterId: string }[]): Promise<(Character & { ownerId: string })[]> {
  const valid = pairs.filter((p) => ObjectId.isValid(p.characterId));
  if (!valid.length) return [];
  const docs = await collection()
    .find({ $or: valid.map((p) => ({ _id: new ObjectId(p.characterId), userId: p.userId })) })
    .limit(20)
    .toArray();
  return docs.map((d) => ({ ...toCharacter(d), ownerId: d.userId }));
}
