import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "./db";
import { notifyTables } from "./realtime";

// Pictures the DM uploads for tokens. One for a kind of monster (`monsterId`) goes on every token of
// that monster in the campaign, now and later; one without is for a single token (an NPC). Tokens
// keep only the picture's id, so the map stays small; the picture is served from its own cached URL.
// A changed picture gets a new id, so cached copies never go stale.

interface TokenImageDoc {
  campaignId: ObjectId;
  monsterId?: string;
  dataUrl: string;
  createdAt: Date;
}

const images = () => getDb().collection<TokenImageDoc>("campaign_token_images");
const maps = () => getDb().collection("campaign_maps");
const oid = (id: string) => (ObjectId.isValid(id) ? new ObjectId(id) : null);
const bump = { $inc: { version: 1 }, $currentDate: { updatedAt: true as const } };

export async function getTokenImage(campaignId: string, imageId: string): Promise<string | null> {
  const c = oid(campaignId), i = oid(imageId);
  if (!c || !i) return null;
  return (await images().findOne({ _id: i, campaignId: c }, { projection: { dataUrl: 1 } }))?.dataUrl ?? null;
}

/** The picture new tokens of this monster get, if the DM set one. */
export async function monsterImageId(campaignId: string, monsterId: string): Promise<string | undefined> {
  const c = oid(campaignId);
  if (!c) return undefined;
  return (await images().findOne({ campaignId: c, monsterId }, { projection: { _id: 1 }, sort: { createdAt: -1 } }))?._id.toHexString();
}

/** Set (or with null, remove) the picture of every token of a monster, across the campaign's maps. */
export async function setMonsterImage(campaignId: string, monsterId: string, dataUrl: string | null): Promise<string | null> {
  const c = oid(campaignId);
  if (!c) return null;
  notifyTables(campaignId);
  const old = (await images().find({ campaignId: c, monsterId }, { projection: { _id: 1 } }).toArray()).map((d) => d._id.toHexString());
  const id = dataUrl ? (await images().insertOne({ campaignId: c, monsterId, dataUrl, createdAt: new Date() })).insertedId : null;
  await images().deleteMany({ campaignId: c, monsterId, ...(id ? { _id: { $ne: id } } : {}) });
  // A new picture goes on every token of the monster; taking it away leaves tokens that have their own.
  const update = id ? { $set: { "tokens.$[t].imageId": id.toHexString() } } : { $unset: { "tokens.$[t].imageId": "" } };
  const which = id ? { "t.monsterId": monsterId } : { "t.monsterId": monsterId, "t.imageId": { $in: old } };
  await maps().updateMany({ campaignId: c, "tokens.monsterId": monsterId }, { ...update, ...bump }, { arrayFilters: [which] });
  return id?.toHexString() ?? null;
}

/** Set (or remove) one token's own picture. */
export async function setOneTokenImage(campaignId: string, mapId: string, tokenId: string, dataUrl: string | null): Promise<boolean> {
  const c = oid(campaignId), m = oid(mapId);
  if (!c || !m) return false;
  notifyTables(campaignId);
  const map = await maps().findOne({ _id: m, campaignId: c, "tokens.id": tokenId }, { projection: { "tokens.$": 1 } });
  const old = (map?.tokens as { imageId?: string; monsterId?: string }[] | undefined)?.[0];
  if (!map || !old) return false;
  const id = dataUrl ? (await images().insertOne({ campaignId: c, dataUrl, createdAt: new Date() })).insertedId.toHexString() : null;
  const set = id ? { $set: { "tokens.$.imageId": id } } : { $unset: { "tokens.$.imageId": "" } };
  await maps().updateOne({ _id: m, campaignId: c, "tokens.id": tokenId }, { ...set, ...bump });
  // The token's previous picture of its own (not a monster kind's) goes.
  const prev = old.imageId ? oid(old.imageId) : null;
  if (prev) await images().deleteOne({ _id: prev, campaignId: c, monsterId: { $exists: false } });
  return true;
}

export async function removeCampaignTokenImages(campaignId: string) {
  const c = oid(campaignId);
  if (c) await images().deleteMany({ campaignId: c });
}
