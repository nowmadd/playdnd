import "server-only";
// Applies the turn rules (./turnRules.ts) to changes players make to their characters mid-fight.
import { campaignIdsWithCharacter, combatModeOf } from "../campaigns";
import { modifyPlay } from "../characters";
import { emptyPlay, slotKey, type PlayState } from "../character/play";
import type { Character } from "../character/schema";
import { getCombat } from "../combatStore";
import { mapTokens } from "../maps";
import { sheetOf } from "./party";
import { checkPlayChange, markSlotSpell, type FightSpot, type PlayLimits } from "./turnRules";

/**
 * The character's place in a campaign's running fight (round 1 on), if it's in one. In "Map and turns
 * only" mode there's none: the turn rules aren't checked, so players use their sheets freely.
 */
export async function fightSpot(campaignId: string, characterId: string): Promise<(FightSpot & { tokenId: string }) | undefined> {
  const combat = await getCombat(campaignId);
  if (!combat || combat.round < 1) return undefined;
  if ((await combatModeOf(campaignId)) === "free") return undefined;
  const map = await mapTokens(campaignId, combat.mapId);
  const token = map?.tokens.find((t) => t.characterId === characterId);
  if (!token || !combat.order.some((e) => e.tokenId === token.id)) return undefined;
  return { myTurn: combat.order[combat.turn]?.tokenId === token.id, round: combat.round, tokenId: token.id };
}

/** The fight a character is in at any of its campaigns. */
export async function spotForCharacter(characterId: string): Promise<FightSpot | undefined> {
  for (const id of await campaignIdsWithCharacter(characterId)) {
    const spot = await fightSpot(id, characterId);
    if (spot) return spot;
  }
  return undefined;
}

export function limitsOf(c: Character, play: PlayState): PlayLimits {
  const { s, maxHp } = sheetOf(c, play);
  return { maxHp, speed: s.speed, slots: s.spellSlots.map((k) => ({ key: slotKey(k), level: k.level, count: k.count })), resources: s.resources };
}

/**
 * Change a character the way a player would, refusing what the rules don't allow. `change` returns
 * the new state, an error, or null to change nothing.
 */
export async function guardedModify(
  ownerId: string,
  characterId: string,
  spot: FightSpot | undefined,
  change: (play: PlayState, c: Character) => PlayState | { error: string } | null,
): Promise<{ play: PlayState } | { error: string }> {
  let error: string | undefined;
  const after = await modifyPlay(ownerId, characterId, (p, c) => {
    error = undefined;
    const before: PlayState = { ...emptyPlay(), ...p };
    const next = change(before, c);
    if (!next) return null;
    if ("error" in next) return ((error = next.error), null);
    const problem = checkPlayChange(before, next, limitsOf(c, next), spot);
    if (problem) return ((error = problem), null);
    return markSlotSpell(before, next, spot);
  });
  if (error) return { error };
  if (!after) return { error: "Couldn't change the sheet." };
  return { play: after };
}
