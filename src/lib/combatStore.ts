import "server-only";
import { ObjectId, type WithId } from "mongodb";
import { getDb } from "./db";
import type { CombatEntry } from "./vtt/combat";

// The fight going on in a campaign: one record per campaign, while combat lasts.

/** Damage or healing waiting for the DM's Apply (in "App rolls, DM confirms" mode). */
export interface PendingTarget {
  tokenId: string;
  name: string;
  amount: number;
  heal?: boolean;
  /** A Critical Hit: a character at 0 HP takes two Death Save failures. */
  crit?: boolean;
  /** How the amount was worked out ("7 Slashing", "3 Fire (resistance)"). */
  lines: string[];
}

export interface PendingResult {
  id: string;
  at: string;
  title: string;
  targets: PendingTarget[];
}

export interface CombatState {
  mapId: string;
  /** 0 while Initiative is being rolled; 1 and up once the fight starts. */
  round: number;
  /** Index into `order` of the creature whose turn it is. */
  turn: number;
  order: CombatEntry[];
  pending: PendingResult[];
  version: number;
}

interface CombatDoc extends CombatState {
  campaignId: ObjectId;
  startedAt: Date;
}

const fights = () => getDb().collection<CombatDoc>("campaign_combat");

let indexesReady: Promise<unknown> | undefined;
function ensureIndexes() {
  indexesReady ??= fights()
    .createIndex({ campaignId: 1 }, { unique: true })
    .catch((err) => {
      indexesReady = undefined;
      throw err;
    });
  return indexesReady;
}

const oid = (id: string) => (ObjectId.isValid(id) ? new ObjectId(id) : null);
const toState = ({ mapId, round, turn, order, pending, version }: WithId<CombatDoc>): CombatState => ({ mapId, round, turn, order, pending, version });

export async function getCombat(campaignId: string): Promise<CombatState | null> {
  const c = oid(campaignId);
  if (!c) return null;
  const doc = await fights().findOne({ campaignId: c });
  return doc ? toState(doc) : null;
}

/** Start a fight (replacing any earlier one). */
export async function beginCombat(campaignId: string, mapId: string, order: CombatEntry[]): Promise<CombatState | null> {
  const c = oid(campaignId);
  if (!c) return null;
  await ensureIndexes();
  const state: CombatState = { mapId, round: 0, turn: 0, order, pending: [], version: 1 };
  await fights().replaceOne({ campaignId: c }, { ...state, campaignId: c, startedAt: new Date() }, { upsert: true });
  return state;
}

/** Change the fight from its latest state; retried if someone else changed it in between. */
export async function updateCombat(campaignId: string, change: (s: CombatState) => CombatState | null, tries = 6): Promise<CombatState | null> {
  const c = oid(campaignId);
  if (!c) return null;
  for (let i = 0; i < tries; i++) {
    const doc = await fights().findOne({ campaignId: c });
    if (!doc) return null;
    const next = change(toState(doc));
    if (!next) return null;
    const { mapId, round, turn, order, pending } = next;
    const result = await fights().updateOne({ campaignId: c, version: doc.version }, { $set: { mapId, round, turn, order, pending: pending.slice(-30) }, $inc: { version: 1 } });
    if (result.matchedCount === 1) return { ...next, version: doc.version + 1 };
  }
  return null;
}

export async function endCombatRecord(campaignId: string): Promise<boolean> {
  const c = oid(campaignId);
  if (!c) return false;
  return (await fights().deleteOne({ campaignId: c })).deletedCount === 1;
}
