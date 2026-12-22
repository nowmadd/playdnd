import "server-only";
import { getCampaign } from "../campaigns";
import { getTableCharacters } from "../characters";
import type { Character } from "../character/schema";
import { getCombat, type CombatState } from "../combatStore";
import { mapTokens } from "../maps";
import type { MapGrid, MapToken } from "./map";
import { pcFighter, tokenFighter, type Fighter } from "./fighters";
import type { CampaignView } from "./table";

export interface Fight {
  campaign: CampaignView;
  isDm: boolean;
  userId: string;
  mapId: string;
  map: MapGrid & { tokens: MapToken[] };
  combat: CombatState | null;
  fighters: Map<string, Fighter>;
  fighter: (tokenId: string) => Fighter | undefined;
}

/**
 * Everything a combat action needs, for the campaign's DM or a member: the map the fight is on (or the
 * one given), its tokens as fighters, and the fight itself. Null if the user isn't at the table.
 */
export async function loadFight(userId: string, campaignId: string, mapId?: string): Promise<Fight | null> {
  const campaign = await getCampaign(userId, campaignId);
  if (!campaign) return null;
  const combat = await getCombat(campaign.id);
  const id = mapId ?? combat?.mapId ?? campaign.activeMapId;
  if (!id) return null;
  const map = await mapTokens(campaign.id, id);
  if (!map) return null;
  const pairs = map.tokens.flatMap((t) => (t.characterId && t.ownerId && campaign.members.some((m) => m.userId === t.ownerId && m.characterId === t.characterId) ? [{ userId: t.ownerId, characterId: t.characterId }] : []));
  const characters = await getTableCharacters(pairs);
  const byId = new Map<string, Character & { ownerId: string }>(characters.map((c) => [c.id, c]));
  const fighters = new Map<string, Fighter>();
  for (const t of map.tokens) {
    const c = t.characterId ? byId.get(t.characterId) : undefined;
    try {
      fighters.set(t.id, c ? pcFighter(t, c) : tokenFighter(t));
    } catch {
      fighters.set(t.id, tokenFighter(t));
    }
  }
  return { campaign, isDm: campaign.dm.userId === userId, userId, mapId: id, map, combat, fighters, fighter: (tokenId) => fighters.get(tokenId) };
}
