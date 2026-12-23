// After a token moves in a fight: ask each enemy whose reach it left whether to take an
// Opportunity Attack (the prompt shows to whoever controls that enemy). Server-side.
import { randomBytes } from "node:crypto";
import { addEvent } from "../campaigns";
import { updateCombat, type OaPrompt } from "../combatStore";
import { loadFight } from "./fight";
import { provoked, type Watcher } from "./opportunity";

export async function promptOpportunity(user: { id: string; name: string }, campaignId: string, mapId: string, tokenId: string, from: { x: number; y: number }) {
  const f = await loadFight(user.id, campaignId, mapId);
  const c = f?.combat;
  // No prompts in "Map and turns only" mode.
  if (!f || !c || c.round < 1 || c.mapId !== mapId || f.campaign.combatMode === "free") return;
  const inFight = new Set(c.order.map((e) => e.tokenId));
  const mover = f.fighter(tokenId);
  if (!mover || mover.out || !inFight.has(tokenId)) return;
  const to = { x: mover.token.x, y: mover.token.y };
  if (to.x === from.x && to.y === from.y) return;
  const watchers: Watcher[] = [...f.fighters.values()]
    .filter((w) => inFight.has(w.token.id))
    .map((w) => ({
      token: w.token,
      side: w.side,
      conditions: w.conditions,
      out: w.out || !!w.pc?.play.dead || (!!w.pc && (w.pc.play.hp ?? w.pc.maxHp) <= 0),
      reach: Math.max(5, ...w.attacks.map((a) => a.reach.reach ?? 0)),
      reactionUsed: !!c.order.find((e) => e.tokenId === w.token.id)?.reaction || !!w.pc?.play.turn?.reaction,
    }));
  const ids = provoked({ token: mover.token, side: mover.side, disengaged: !!mover.pc?.play.turn?.disengage }, from, to, watchers);
  if (!ids.length) return;
  const at = new Date().toISOString();
  const fresh: OaPrompt[] = ids.map((attacker) => ({ id: randomBytes(5).toString("hex"), attacker, target: tokenId, at }));
  await updateCombat(f.campaign.id, (now) => ({ ...now, prompts: [...now.prompts.filter((p) => !(p.target === tokenId && ids.includes(p.attacker))), ...fresh] }));
  const names = ids.map((id) => f.fighter(id)?.name).join(", ");
  const hidden = !!mover.token.hidden || ids.every((id) => f.fighter(id)?.token.hidden);
  await addEvent(f.campaign.id, { userId: user.id, name: user.name, kind: "system", text: `${mover.name} leaves the reach of ${names}: an Opportunity Attack is possible.`, ...(hidden ? { to: "dm" as const } : {}) });
}
