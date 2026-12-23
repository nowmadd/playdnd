import "server-only";
import { randomBytes } from "node:crypto";
import { ObjectId, type WithId } from "mongodb";
import { getDb } from "./db";
import type { CombatMode } from "./vtt/combat";
import type { RollResult } from "./vtt/dice";
import { MAX_MEMBERS, visibleFilter, type CampaignView, type TableEvent, type TableMember } from "./vtt/table";
import { notifyTables } from "./realtime";

// Data access for campaigns and their table log. Reads and writes check membership in the
// query itself, so someone outside a campaign can't read or change it even with its id.

interface CampaignDoc {
  name: string;
  dmId: string;
  dmName: string;
  members: (TableMember & { joinedAt: Date })[];
  inviteCode: string;
  /** The map players see right now. */
  activeMapId?: string;
  /** How much the app does in a fight (see vtt/combat.ts); "confirm" when not set. */
  combatMode?: CombatMode;
  /** The level new characters start at (1 when not set), and whether they get the extra starting money. */
  startLevel?: number;
  extraGold?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface EventDoc {
  campaignId: ObjectId;
  at: Date;
  userId: string;
  name: string;
  kind: TableEvent["kind"];
  text: string;
  roll?: RollResult;
  label?: string;
  rolls?: { label: string; roll: RollResult }[];
  to?: string;
}

const campaigns = () => getDb().collection<CampaignDoc>("campaigns");
const events = () => getDb().collection<EventDoc>("campaign_events");

let indexesReady: Promise<unknown> | undefined;
function ensureIndexes() {
  indexesReady ??= Promise.all([
    campaigns().createIndex({ inviteCode: 1 }, { unique: true }),
    campaigns().createIndex({ dmId: 1 }),
    campaigns().createIndex({ "members.userId": 1 }),
    events().createIndex({ campaignId: 1, at: 1 }),
  ]).catch((err) => {
    indexesReady = undefined; // retry on the next call
    throw err;
  });
  return indexesReady;
}

/** 10 characters from an alphabet without look-alikes (no 0/O, 1/l/I). */
function inviteCode(): string {
  const alphabet = "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
  return Array.from(randomBytes(10), (b) => alphabet[b % alphabet.length]).join("");
}

const oid = (id: string) => (ObjectId.isValid(id) ? new ObjectId(id) : null);
const memberOf = (userId: string) => ({ $or: [{ dmId: userId }, { "members.userId": userId }] });

function toView(doc: WithId<CampaignDoc>, viewerId: string): CampaignView {
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    dm: { userId: doc.dmId, name: doc.dmName },
    members: doc.members.map(({ userId, name, characterId }) => ({ userId, name, ...(characterId ? { characterId } : {}) })),
    ...(doc.dmId === viewerId ? { inviteCode: doc.inviteCode } : {}),
    ...(doc.activeMapId ? { activeMapId: doc.activeMapId } : {}),
    combatMode: doc.combatMode ?? "confirm",
    startLevel: doc.startLevel ?? 1,
    extraGold: !!doc.extraGold,
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function createCampaign(user: { id: string; name: string }, name: string): Promise<string> {
  await ensureIndexes();
  const now = new Date();
  const result = await campaigns().insertOne({ name, dmId: user.id, dmName: user.name, members: [], inviteCode: inviteCode(), createdAt: now, updatedAt: now });
  const id = result.insertedId.toHexString();
  await addEvent(id, { userId: user.id, name: user.name, kind: "system", text: `${user.name} started the campaign as Dungeon Master.` });
  return id;
}

export async function listCampaigns(userId: string): Promise<CampaignView[]> {
  const docs = await campaigns().find(memberOf(userId)).sort({ updatedAt: -1 }).limit(100).toArray();
  return docs.map((d) => toView(d, userId));
}

/** The campaign if the user is its DM or a member; null otherwise. */
export async function getCampaign(userId: string, id: string): Promise<CampaignView | null> {
  const _id = oid(id);
  if (!_id) return null;
  const doc = await campaigns().findOne({ _id, ...memberOf(userId) });
  return doc ? toView(doc, userId) : null;
}

/** What an invite link shows before joining. */
export async function findInvite(code: string): Promise<{ id: string; name: string; dmName: string; dmId: string; members: string[]; full: boolean } | null> {
  const doc = await campaigns().findOne({ inviteCode: code });
  if (!doc) return null;
  return { id: doc._id.toHexString(), name: doc.name, dmName: doc.dmName, dmId: doc.dmId, members: doc.members.map((m) => m.userId), full: doc.members.length >= MAX_MEMBERS };
}

export type JoinResult = { ok: true; id: string } | { ok: false; error: string };

export async function joinCampaign(user: { id: string; name: string }, code: string): Promise<JoinResult> {
  const found = await findInvite(code);
  if (!found) return { ok: false, error: "That invite isn't valid any more. Ask your DM for a new link." };
  if (found.dmId === user.id || found.members.includes(user.id)) return { ok: true, id: found.id };
  // Matches only while the code is unchanged, the user isn't in yet and there's room, so two clicks join once.
  const result = await campaigns().updateOne(
    { inviteCode: code, dmId: { $ne: user.id }, "members.userId": { $ne: user.id }, [`members.${MAX_MEMBERS - 1}`]: { $exists: false } },
    { $push: { members: { userId: user.id, name: user.name, joinedAt: new Date() } }, $set: { updatedAt: new Date() } },
  );
  if (result.matchedCount !== 1) {
    const again = await findInvite(code);
    if (again?.members.includes(user.id)) return { ok: true, id: again.id };
    return { ok: false, error: again?.full ? `This campaign is full (${MAX_MEMBERS} players).` : "That invite isn't valid any more." };
  }
  await addEvent(found.id, { userId: user.id, name: user.name, kind: "system", text: `${user.name} joined the table.` });
  return { ok: true, id: found.id };
}

/** A player leaves (the DM can't leave; they delete the campaign instead). */
export async function leaveCampaign(user: { id: string; name: string }, id: string): Promise<boolean> {
  notifyTables(id);
  const _id = oid(id);
  if (!_id) return false;
  const result = await campaigns().updateOne({ _id, "members.userId": user.id }, { $pull: { members: { userId: user.id } }, $set: { updatedAt: new Date() } });
  if (result.modifiedCount === 1) await addEvent(id, { userId: user.id, name: user.name, kind: "system", text: `${user.name} left the table.` });
  return result.modifiedCount === 1;
}

export async function removeMember(dm: { id: string; name: string }, id: string, memberId: string): Promise<boolean> {
  notifyTables(id);
  const _id = oid(id);
  if (!_id) return false;
  const doc = await campaigns().findOne({ _id, dmId: dm.id });
  const member = doc?.members.find((m) => m.userId === memberId);
  if (!member) return false;
  const result = await campaigns().updateOne({ _id, dmId: dm.id }, { $pull: { members: { userId: memberId } }, $set: { updatedAt: new Date() } });
  if (result.modifiedCount === 1) await addEvent(id, { userId: dm.id, name: dm.name, kind: "system", text: `${member.name} was removed from the table.` });
  return result.modifiedCount === 1;
}

/** Bring a character to the table (or none). The caller checks the character belongs to the user. */
export async function setMemberCharacter(userId: string, id: string, characterId: string | null): Promise<boolean> {
  notifyTables(id);
  const _id = oid(id);
  if (!_id) return false;
  const result = await campaigns().updateOne(
    { _id, "members.userId": userId },
    characterId ? { $set: { "members.$.characterId": characterId, updatedAt: new Date() } } : { $unset: { "members.$.characterId": "" }, $set: { updatedAt: new Date() } },
  );
  return result.matchedCount === 1;
}

export async function setCombatMode(dmId: string, id: string, mode: CombatMode): Promise<boolean> {
  notifyTables(id);
  const _id = oid(id);
  if (!_id) return false;
  return (await campaigns().updateOne({ _id, dmId }, { $set: { combatMode: mode } })).matchedCount === 1;
}

/** A campaign's combat mode, for server code that has only its id. */
export async function combatModeOf(id: string): Promise<CombatMode> {
  const _id = oid(id);
  const doc = _id ? await campaigns().findOne({ _id }, { projection: { combatMode: 1 } }) : null;
  return doc?.combatMode ?? "confirm";
}

/** Campaigns a character plays in (to find a fight it's in). */
export async function campaignIdsWithCharacter(characterId: string): Promise<string[]> {
  const docs = await campaigns().find({ "members.characterId": characterId }, { projection: { _id: 1 } }).limit(20).toArray();
  return docs.map((d) => d._id.toHexString());
}

export async function setStartLevel(dmId: string, id: string, startLevel: number, extraGold: boolean): Promise<boolean> {
  notifyTables(id);
  const _id = oid(id);
  if (!_id) return false;
  return (await campaigns().updateOne({ _id, dmId }, { $set: { startLevel, extraGold } })).matchedCount === 1;
}

/** Show a map to the table (or none). The caller checks the map belongs to the campaign. */
export async function setActiveMap(dmId: string, id: string, mapId: string | null): Promise<boolean> {
  notifyTables(id);
  const _id = oid(id);
  if (!_id) return false;
  const result = mapId
    ? await campaigns().updateOne({ _id, dmId }, { $set: { activeMapId: mapId, updatedAt: new Date() } })
    : await campaigns().updateOne({ _id, dmId }, { $unset: { activeMapId: "" }, $set: { updatedAt: new Date() } });
  return result.matchedCount === 1;
}

export async function renameCampaign(dmId: string, id: string, name: string): Promise<boolean> {
  notifyTables(id);
  const _id = oid(id);
  if (!_id) return false;
  return (await campaigns().updateOne({ _id, dmId }, { $set: { name, updatedAt: new Date() } })).matchedCount === 1;
}

/** A new invite code; old links stop working. */
export async function resetInvite(dmId: string, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  return (await campaigns().updateOne({ _id, dmId }, { $set: { inviteCode: inviteCode() } })).matchedCount === 1;
}

export async function deleteCampaign(dmId: string, id: string): Promise<boolean> {
  notifyTables(id);
  const _id = oid(id);
  if (!_id) return false;
  const result = await campaigns().deleteOne({ _id, dmId });
  if (result.deletedCount === 1) await Promise.all([events().deleteMany({ campaignId: _id }), getDb().collection("campaign_maps").deleteMany({ campaignId: _id }), getDb().collection("campaign_combat").deleteMany({ campaignId: _id }), getDb().collection("campaign_token_images").deleteMany({ campaignId: _id })]);
  return result.deletedCount === 1;
}

export async function addEvent(campaignId: string, e: Omit<EventDoc, "campaignId" | "at">): Promise<TableEvent> {
  notifyTables(campaignId);
  const doc: EventDoc = { ...e, campaignId: new ObjectId(campaignId), at: new Date() };
  if (!doc.to) delete doc.to;
  if (!doc.roll) delete doc.roll;
  if (!doc.label) delete doc.label;
  if (!doc.rolls?.length) delete doc.rolls;
  const result = await events().insertOne(doc);
  return toEvent({ ...doc, _id: result.insertedId });
}

function toEvent(d: WithId<EventDoc>): TableEvent {
  return {
    id: d._id.toHexString(),
    at: d.at.toISOString(),
    userId: d.userId,
    name: d.name,
    kind: d.kind,
    text: d.text,
    ...(d.roll ? { roll: d.roll } : {}),
    ...(d.label ? { label: d.label } : {}),
    ...(d.rolls ? { rolls: d.rolls } : {}),
    ...(d.to ? { to: d.to } : {}),
  };
}

/**
 * The log as the viewer may see it, oldest first. With `since`, only newer lines (a few seconds
 * of overlap, since servers' clocks differ slightly; the browser drops lines it already has).
 */
export async function listEvents(campaignId: string, viewerId: string, dmId: string, since?: Date, limit = 150): Promise<TableEvent[]> {
  const _id = oid(campaignId);
  if (!_id) return [];
  const filter = { campaignId: _id, ...visibleFilter(viewerId, dmId), ...(since ? { at: { $gte: new Date(since.getTime() - 5000) } } : {}) };
  const docs = await events().find(filter).sort({ at: -1, _id: -1 }).limit(limit).toArray();
  return docs.reverse().map(toEvent);
}
