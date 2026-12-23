import "server-only";
import { randomBytes } from "node:crypto";
import { ObjectId, type WithId } from "mongodb";
import { getDb } from "./db";
import { MAX_MAPS, MAX_TOKENS, clampToMap, tokensFor, type MapGrid, type MapSummary, type MapToken, type MapView } from "./vtt/map";
import { notifyTables } from "./realtime";

// Battle maps of a campaign. Who may do what is checked by the caller against the campaign
// (DM or member); every query here also matches the campaign id, so a map id from another
// campaign changes nothing.

interface MapDoc extends MapGrid {
  campaignId: ObjectId;
  name: string;
  image?: string;
  imageWidth?: number;
  imageHeight?: number;
  imageVersion?: number;
  tokens: MapToken[];
  /** Goes up on every change, so browsers know their copy is stale. */
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

const maps = () => getDb().collection<MapDoc>("campaign_maps");

let indexesReady: Promise<unknown> | undefined;
function ensureIndexes() {
  indexesReady ??= maps()
    .createIndex({ campaignId: 1 })
    .catch((err) => {
      indexesReady = undefined;
      throw err;
    });
  return indexesReady;
}

const oid = (id: string) => (ObjectId.isValid(id) ? new ObjectId(id) : null);
const key = (campaignId: string, mapId: string) => {
  const c = oid(campaignId), m = oid(mapId);
  return c && m ? { _id: m, campaignId: c } : null;
};
const tokenId = () => randomBytes(6).toString("hex");
const bump = () => ({ $inc: { version: 1 }, $currentDate: { updatedAt: true as const } });

function toView(d: WithId<MapDoc>, viewerId: string, dmId: string): MapView {
  return {
    id: d._id.toHexString(),
    name: d.name,
    cols: d.cols,
    rows: d.rows,
    cell: d.cell,
    offsetX: d.offsetX,
    offsetY: d.offsetY,
    showGrid: d.showGrid,
    ...(d.imageVersion ? { image: { width: d.imageWidth!, height: d.imageHeight!, version: d.imageVersion } } : {}),
    tokens: tokensFor(d.tokens, viewerId, dmId),
    version: d.version,
  };
}

export async function listMaps(campaignId: string): Promise<MapSummary[]> {
  const c = oid(campaignId);
  if (!c) return [];
  const docs = await maps().find({ campaignId: c }, { projection: { name: 1, imageVersion: 1 } }).sort({ createdAt: 1 }).limit(MAX_MAPS).toArray();
  return docs.map((d) => ({ id: d._id.toHexString(), name: d.name, hasImage: !!d.imageVersion }));
}

export async function getMap(campaignId: string, mapId: string, viewerId: string, dmId: string): Promise<MapView | null> {
  const k = key(campaignId, mapId);
  if (!k) return null;
  const doc = await maps().findOne(k, { projection: { image: 0 } });
  return doc ? toView(doc, viewerId, dmId) : null;
}

export async function getMapImage(campaignId: string, mapId: string): Promise<{ dataUrl: string; version: number } | null> {
  const k = key(campaignId, mapId);
  if (!k) return null;
  const doc = await maps().findOne(k, { projection: { image: 1, imageVersion: 1 } });
  return doc?.image ? { dataUrl: doc.image, version: doc.imageVersion ?? 1 } : null;
}

export async function createMap(campaignId: string, name: string, grid: MapGrid): Promise<string | null> {
  notifyTables(campaignId);
  const c = oid(campaignId);
  if (!c) return null;
  await ensureIndexes();
  if ((await maps().countDocuments({ campaignId: c })) >= MAX_MAPS) return null;
  const now = new Date();
  const result = await maps().insertOne({ campaignId: c, name, ...grid, tokens: [], version: 1, createdAt: now, updatedAt: now });
  return result.insertedId.toHexString();
}

/** Change the name or grid. Tokens pushed off a smaller grid move back onto it. */
export async function updateMap(campaignId: string, mapId: string, name: string, grid: MapGrid): Promise<boolean> {
  notifyTables(campaignId);
  const k = key(campaignId, mapId);
  if (!k) return false;
  const doc = await maps().findOne(k, { projection: { tokens: 1 } });
  if (!doc) return false;
  const tokens = doc.tokens.map((t) => ({ ...t, ...clampToMap(t.x, t.y, t.size, grid) }));
  return (await maps().updateOne(k, { $set: { name, ...grid, tokens }, ...bump() })).matchedCount === 1;
}

/** Replace the image; the grid is set by the caller in the same step. */
export async function setMapImage(campaignId: string, mapId: string, dataUrl: string, width: number, height: number, grid: MapGrid): Promise<boolean> {
  notifyTables(campaignId);
  const k = key(campaignId, mapId);
  if (!k) return false;
  const doc = await maps().findOne(k, { projection: { tokens: 1 } });
  if (!doc) return false;
  const tokens = doc.tokens.map((t) => ({ ...t, ...clampToMap(t.x, t.y, t.size, grid) }));
  const result = await maps().updateOne(k, {
    $set: { image: dataUrl, imageWidth: width, imageHeight: height, ...grid, tokens },
    $inc: { version: 1, imageVersion: 1 },
    $currentDate: { updatedAt: true },
  });
  return result.matchedCount === 1;
}

export async function removeMapImage(campaignId: string, mapId: string): Promise<boolean> {
  notifyTables(campaignId);
  const k = key(campaignId, mapId);
  if (!k) return false;
  return (await maps().updateOne(k, { $unset: { image: "", imageWidth: "", imageHeight: "", imageVersion: "" }, $set: { offsetX: 0, offsetY: 0, cell: 70 }, ...bump() })).matchedCount === 1;
}

export async function deleteMap(campaignId: string, mapId: string): Promise<boolean> {
  notifyTables(campaignId);
  const k = key(campaignId, mapId);
  if (!k) return false;
  return (await maps().deleteOne(k)).deletedCount === 1;
}

export async function addTokens(campaignId: string, mapId: string, tokens: Omit<MapToken, "id">[]): Promise<MapToken[] | null> {
  notifyTables(campaignId);
  const k = key(campaignId, mapId);
  if (!k || !tokens.length) return null;
  const made = tokens.map((t) => ({ ...t, id: tokenId() }));
  // Only while there's room.
  const result = await maps().updateOne({ ...k, [`tokens.${MAX_TOKENS - made.length}`]: { $exists: false } }, { $push: { tokens: { $each: made } }, ...bump() });
  return result.matchedCount === 1 ? made : null;
}

/**
 * Move a token. `ownerId` limits it to that player's tokens (the DM passes none).
 * Returns the map's new version, or null if nothing matched.
 */
export async function moveToken(campaignId: string, mapId: string, id: string, x: number, y: number, ownerId?: string): Promise<number | null> {
  notifyTables(campaignId);
  const k = key(campaignId, mapId);
  if (!k) return null;
  const doc = await maps().findOne({ ...k, tokens: { $elemMatch: { id, ...(ownerId ? { ownerId } : {}) } } }, { projection: { tokens: 1, cols: 1, rows: 1 } });
  const token = doc?.tokens.find((t) => t.id === id);
  if (!doc || !token) return null;
  const spot = clampToMap(x, y, token.size, doc);
  const after = await maps().findOneAndUpdate(
    { ...k, "tokens.id": id },
    { $set: { "tokens.$.x": spot.x, "tokens.$.y": spot.y }, ...bump() },
    { returnDocument: "after", projection: { version: 1 } },
  );
  return after?.version ?? null;
}

export async function updateToken(campaignId: string, mapId: string, id: string, change: Partial<Pick<MapToken, "name" | "hidden" | "color" | "size">>): Promise<boolean> {
  notifyTables(campaignId);
  const k = key(campaignId, mapId);
  if (!k) return false;
  const set: Record<string, unknown> = {};
  for (const [f, v] of Object.entries(change)) if (v !== undefined) set[`tokens.$.${f}`] = v;
  if (!Object.keys(set).length) return false;
  return (await maps().updateOne({ ...k, "tokens.id": id }, { $set: set, ...bump() })).matchedCount === 1;
}

export async function removeToken(campaignId: string, mapId: string, id: string): Promise<boolean> {
  notifyTables(campaignId);
  const k = key(campaignId, mapId);
  if (!k) return false;
  return (await maps().updateOne({ ...k, "tokens.id": id }, { $pull: { tokens: { id } }, ...bump() })).matchedCount === 1;
}

/** The raw tokens (DM view), for placing new ones. */
export async function mapTokens(campaignId: string, mapId: string): Promise<(MapGrid & { tokens: MapToken[] }) | null> {
  const k = key(campaignId, mapId);
  if (!k) return null;
  return maps().findOne(k, { projection: { image: 0 } });
}

/**
 * Change one token from its current state (damage, healing, conditions). Retried if the map changed in
 * between (someone moved a token), so no change is lost. Returns the token as saved, or null.
 */
export async function updateTokenWith(campaignId: string, mapId: string, id: string, change: (t: MapToken) => MapToken | null, tries = 6): Promise<MapToken | null> {
  notifyTables(campaignId);
  const k = key(campaignId, mapId);
  if (!k) return null;
  for (let i = 0; i < tries; i++) {
    const doc = await maps().findOne({ ...k, "tokens.id": id }, { projection: { tokens: 1, version: 1 } });
    const token = doc?.tokens.find((t) => t.id === id);
    if (!doc || !token) return null;
    const next = change(token);
    if (!next) return null;
    const clean = Object.fromEntries(Object.entries({ ...next, id }).filter(([, v]) => v !== undefined)) as unknown as MapToken;
    const result = await maps().updateOne({ ...k, version: doc.version, "tokens.id": id }, { $set: { "tokens.$": clean }, ...bump() });
    if (result.matchedCount === 1) return clean;
  }
  return null;
}
