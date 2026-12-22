import "server-only";
import { getCampaign, listEvents } from "../campaigns";
import { getTableCharacters } from "../characters";
import { getMap, listMaps, mapTokens } from "../maps";
import { getCombat } from "../combatStore";
import type { MapSummary, MapView } from "./map";
import { partyCard } from "./party";
import type { CampaignView, CombatView, PartyCard, TableEvent } from "./table";

export interface TableState {
  campaign: CampaignView;
  events: TableEvent[];
  party: PartyCard[];
  /** The map being shown, without its image. */
  map: MapView | null;
  /** Every map of the campaign (DM only). */
  maps?: MapSummary[];
  combat: CombatView | null;
}

/**
 * Everything the table page shows, for a DM or member; null for anyone else.
 * `viewMap` lets the DM look at a map the players don't see (to prepare it).
 */
export async function loadTable(userId: string, id: string, since?: Date, viewMap?: string): Promise<TableState | null> {
  const campaign = await getCampaign(userId, id);
  if (!campaign) return null;
  const pairs = campaign.members.flatMap((m) => (m.characterId ? [{ userId: m.userId, characterId: m.characterId }] : []));
  const isDm = campaign.dm.userId === userId;
  const mapId = isDm && viewMap ? viewMap : campaign.activeMapId;
  const [events, characters, map, maps, fight] = await Promise.all([
    listEvents(campaign.id, userId, campaign.dm.userId, since),
    getTableCharacters(pairs),
    mapId ? getMap(campaign.id, mapId, userId, campaign.dm.userId) : null,
    isDm ? listMaps(campaign.id) : undefined,
    getCombat(campaign.id),
  ]);
  let combat: CombatView | null = null;
  if (fight) {
    // Players don't see hidden creatures in the order.
    const hidden = isDm ? new Set<string>() : new Set(((fight.mapId === map?.id ? null : await mapTokens(campaign.id, fight.mapId))?.tokens ?? []).filter((t) => t.hidden).map((t) => t.id));
    const visible = (id: string) => !hidden.has(id) && (isDm || fight.mapId !== map?.id || map.tokens.some((t) => t.id === id));
    const current = fight.round > 0 ? fight.order[fight.turn]?.tokenId : undefined;
    combat = {
      mapId: fight.mapId,
      round: fight.round,
      order: fight.order.filter((e) => visible(e.tokenId)).map(({ tokenId, initiative, reaction, surprised }) => ({ tokenId, initiative, ...(reaction ? { reaction } : {}), ...(surprised ? { surprised } : {}) })),
      ...(current && visible(current) ? { currentTokenId: current } : {}),
      ...(isDm ? { pending: fight.pending, foes: fight.foes } : {}),
      timers: fight.timers.filter((t) => visible(t.tokenId)).map(({ id, tokenId, condition, until, of, count, save }) => ({ id, tokenId, condition, until, of, count, ...(save ? { save } : {}) })),
      // Each prompt goes to whoever controls the attacker.
      prompts: fight.prompts.filter((p) => isDm || (fight.mapId === map?.id && map.tokens.some((t) => t.id === p.attacker && t.ownerId === userId))),
      version: fight.version,
    };
  }
  const names = new Map(campaign.members.map((m) => [m.userId, m.name]));
  const party = characters.flatMap((c) => {
    try {
      return [partyCard(c, names.get(c.ownerId) ?? "")];
    } catch {
      return []; // one broken character shouldn't stop the table
    }
  });
  // Keep the members' order.
  const order = new Map(pairs.map((p, i) => [p.characterId, i]));
  party.sort((a, b) => (order.get(a.characterId) ?? 0) - (order.get(b.characterId) ?? 0));
  return { campaign, events, party, map, ...(maps ? { maps } : {}), combat };
}
