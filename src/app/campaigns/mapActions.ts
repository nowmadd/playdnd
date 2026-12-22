"use server";

import { z } from "zod";
import { getCampaign, setActiveMap } from "@/lib/campaigns";
import { getTableCharacters } from "@/lib/characters";
import { addTokens, createMap, deleteMap, mapTokens, moveToken, removeMapImage, removeToken, updateMap, updateToken } from "@/lib/maps";
import { getCurrentUser } from "@/lib/session";
import { SIZES, TOKEN_COLORS, clampToMap, feetBetween, freeSpot, gridSchema, mapNameSchema, newTokenSchema, type TokenSize } from "@/lib/vtt/map";
import { fightSpot, guardedModify } from "@/lib/vtt/turnGuard";
import { promptOpportunity } from "@/lib/vtt/opportunityServer";
import type { CampaignView } from "@/lib/vtt/table";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function asDm(id: string): Promise<{ campaign: CampaignView; userId: string } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in again." };
  const campaign = await getCampaign(user.id, String(id));
  if (!campaign) return { error: "This campaign no longer exists." };
  if (campaign.dm.userId !== user.id) return { error: "Only the DM can change maps." };
  return { campaign, userId: user.id };
}

const blankSchema = z.object({ name: mapNameSchema, cols: z.number().int().min(1).max(120), rows: z.number().int().min(1).max(120) });

/** A new map with a blank grid; the first map is shown to the table right away. */
export async function newMap(id: string, raw: unknown): Promise<Result<{ mapId: string }>> {
  const dm = await asDm(id);
  if ("error" in dm) return { ok: false, error: dm.error };
  const parsed = blankSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { name, cols, rows } = parsed.data;
  const mapId = await createMap(dm.campaign.id, name, { cols, rows, cell: 70, offsetX: 0, offsetY: 0, showGrid: true });
  if (!mapId) return { ok: false, error: "A campaign can have up to 30 maps. Delete one first." };
  if (!dm.campaign.activeMapId) await setActiveMap(dm.userId, dm.campaign.id, mapId);
  return { ok: true, mapId };
}

export async function saveMap(id: string, mapId: string, raw: unknown): Promise<Result> {
  const dm = await asDm(id);
  if ("error" in dm) return { ok: false, error: dm.error };
  const parsed = z.object({ name: mapNameSchema, grid: gridSchema }).safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  if (!(await updateMap(dm.campaign.id, String(mapId), parsed.data.name, parsed.data.grid))) return { ok: false, error: "That map no longer exists." };
  return { ok: true };
}

/** Show a map to everyone (or none). */
export async function showMap(id: string, mapId: string | null): Promise<Result> {
  const dm = await asDm(id);
  if ("error" in dm) return { ok: false, error: dm.error };
  if (mapId && !(await mapTokens(dm.campaign.id, String(mapId)))) return { ok: false, error: "That map no longer exists." };
  await setActiveMap(dm.userId, dm.campaign.id, mapId ? String(mapId) : null);
  return { ok: true };
}

export async function removeMap(id: string, mapId: string): Promise<Result> {
  const dm = await asDm(id);
  if ("error" in dm) return { ok: false, error: dm.error };
  if (!(await deleteMap(dm.campaign.id, String(mapId)))) return { ok: false, error: "That map no longer exists." };
  if (dm.campaign.activeMapId === mapId) await setActiveMap(dm.userId, dm.campaign.id, null);
  return { ok: true };
}

export async function clearMapImage(id: string, mapId: string): Promise<Result> {
  const dm = await asDm(id);
  if ("error" in dm) return { ok: false, error: dm.error };
  if (!(await removeMapImage(dm.campaign.id, String(mapId)))) return { ok: false, error: "That map no longer exists." };
  return { ok: true };
}

/** Add a token near the given square (the middle of the DM's view). */
export async function addToken(id: string, mapId: string, raw: unknown, near?: { x: number; y: number }): Promise<Result> {
  const dm = await asDm(id);
  if ("error" in dm) return { ok: false, error: dm.error };
  const parsed = newTokenSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const map = await mapTokens(dm.campaign.id, String(mapId));
  if (!map) return { ok: false, error: "That map no longer exists." };
  const from = near && Number.isFinite(near.x) && Number.isFinite(near.y) ? { x: Math.max(0, Math.round(near.x)), y: Math.max(0, Math.round(near.y)) } : undefined;
  const { hidden, ...token } = parsed.data;
  const spot = freeSpot(map.tokens, token.size, map, from && from.y < map.rows ? from : undefined);
  if (!(await addTokens(dm.campaign.id, String(mapId), [{ ...token, ...spot, ...(hidden ? { hidden: true } : {}) }]))) return { ok: false, error: "This map is full of tokens." };
  return { ok: true };
}

/** A token for each character at the table that doesn't have one on this map yet. */
export async function addPartyTokens(id: string, mapId: string): Promise<Result<{ added: number }>> {
  const dm = await asDm(id);
  if ("error" in dm) return { ok: false, error: dm.error };
  const map = await mapTokens(dm.campaign.id, String(mapId));
  if (!map) return { ok: false, error: "That map no longer exists." };
  const pairs = dm.campaign.members.flatMap((m) => (m.characterId ? [{ userId: m.userId, characterId: m.characterId }] : []));
  const characters = (await getTableCharacters(pairs)).filter((c) => !map.tokens.some((t) => t.characterId === c.id));
  const placed = [...map.tokens];
  const fresh = characters.map((c, i) => {
    const size: TokenSize = (SIZES as readonly string[]).includes(c.size) ? (c.size as TokenSize) : "Medium";
    const token = { name: c.name, size, color: TOKEN_COLORS[(placed.length + i + 5) % TOKEN_COLORS.length], ownerId: c.ownerId, characterId: c.id, ...freeSpot(placed, size, map) };
    placed.push({ ...token, id: "" });
    return token;
  });
  if (!fresh.length) return { ok: true, added: 0 };
  if (!(await addTokens(dm.campaign.id, String(mapId), fresh))) return { ok: false, error: "This map is full of tokens." };
  return { ok: true, added: fresh.length };
}

/** Move a token: the DM moves any, a player only their own. Returns the map version that includes the move. */
export async function moveTokenTo(id: string, mapId: string, tokenId: string, x: number, y: number): Promise<Result<{ version: number }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const campaign = await getCampaign(user.id, String(id));
  if (!campaign) return { ok: false, error: "This campaign no longer exists." };
  if (campaign.activeMapId !== mapId && campaign.dm.userId !== user.id) return { ok: false, error: "The DM changed the map." };
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, error: "That isn't a square on the map." };
  const isDm = campaign.dm.userId === user.id;
  // In a fight a player moves on their own turn, and no further than the movement they have left.
  let charged: { characterId: string; feet: number } | undefined;
  const before = await mapTokens(campaign.id, String(mapId));
  const from = before?.tokens.find((k) => k.id === String(tokenId));
  if (!isDm) {
    const map = before;
    const t = map?.tokens.find((k) => k.id === String(tokenId) && k.ownerId === user.id);
    const spot = t?.characterId ? await fightSpot(campaign.id, t.characterId) : undefined;
    if (map && t?.characterId && spot) {
      if (!spot.myTurn) return { ok: false, error: "It isn't your turn: you can move on your turn." };
      const feet = feetBetween(t, clampToMap(x, y, t.size, map));
      if (feet > 0) {
        const r = await guardedModify(user.id, t.characterId, spot, (p) => ({ ...p, turn: { ...p.turn, moved: (p.turn?.moved ?? 0) + feet } }));
        if ("error" in r) return { ok: false, error: r.error };
        charged = { characterId: t.characterId, feet };
      }
    }
  }
  const version = await moveToken(campaign.id, String(mapId), String(tokenId), x, y, isDm ? undefined : user.id);
  if (version === null) {
    // The move didn't happen: give the movement back.
    if (charged) await guardedModify(user.id, charged.characterId, undefined, (p) => ({ ...p, turn: { ...p.turn, moved: Math.max(0, (p.turn?.moved ?? 0) - charged!.feet) } }));
    return { ok: false, error: "You can only move your own token." };
  }
  // Leaving an enemy's reach in a fight may provoke an Opportunity Attack.
  if (from) await promptOpportunity({ id: user.id, name: user.name }, campaign.id, String(mapId), String(tokenId), { x: from.x, y: from.y });
  return { ok: true, version };
}

const tokenChangeSchema = z.object({ name: newTokenSchema.shape.name.optional(), hidden: z.boolean().optional(), color: newTokenSchema.shape.color.optional(), size: z.enum(SIZES).optional() });

export async function editToken(id: string, mapId: string, tokenId: string, raw: unknown): Promise<Result> {
  const dm = await asDm(id);
  if ("error" in dm) return { ok: false, error: dm.error };
  const parsed = tokenChangeSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  if (!(await updateToken(dm.campaign.id, String(mapId), String(tokenId), parsed.data))) return { ok: false, error: "That token is gone." };
  return { ok: true };
}

export async function deleteToken(id: string, mapId: string, tokenId: string): Promise<Result> {
  const dm = await asDm(id);
  if ("error" in dm) return { ok: false, error: dm.error };
  if (!(await removeToken(dm.campaign.id, String(mapId), String(tokenId)))) return { ok: false, error: "That token is gone." };
  return { ok: true };
}
