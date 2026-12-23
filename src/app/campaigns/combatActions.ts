"use server";

import { randomBytes, randomInt } from "node:crypto";
import { z } from "zod";
import { addEvent, getCampaign, setCombatMode } from "@/lib/campaigns";
import { modifyPlay } from "@/lib/characters";
import { beginCombat, endCombatRecord, getCombat, updateCombat, type FoeTrack, type PendingResult, type PendingTarget } from "@/lib/combatStore";
import { DURATIONS, DURATION_LABELS, makeTimer, onTurnChange } from "@/lib/vtt/timers";
import { addTokens, mapTokens, updateTokenWith } from "@/lib/maps";
import { CONDITION_IDS, concentrate, emptyPlay, heal, rollInitiative, setTempHp, slotKey, spend, spendSlot, startTurn, takeDamage, toggleCondition, type PlayState } from "@/lib/character/play";
import { tableFeatures } from "@/lib/vtt/features";
import { monsterImageId } from "@/lib/tokenImages";
import { getMonster } from "@/lib/rules/monstersSrd";
import { getSpell } from "@/lib/rules";
import { castableSpells } from "@/lib/vtt/spells";
import { SPELLS } from "@/lib/rules/spells";
import { fightSpot, guardedModify } from "@/lib/vtt/turnGuard";
import { castInFight, spendTurn, weaponAttack, type FightSpot, type Use } from "@/lib/vtt/turnRules";

import { getCurrentUser } from "@/lib/session";
import {
  ABILITIES,
  ABILITY_NAMES,
  COMBAT_MODES,
  appRolls,
  MODE_LABELS,
  advanceTurn,
  attackAtDistance,
  attackMode,
  d20Roll,
  rechargeOn,
  saveSituation,
  damagePartSchema,
  damageTaken,
  fmt,
  incapacitated,
  resolveAttack,
  resolveSave,
  rollDamage,
  rollInitiatives,
  sortOrder,
  tokenDistance,
  type CombatEntry,
  type DamagePart,
} from "@/lib/vtt/combat";
import { describeRoll, rollExpression, type RollResult } from "@/lib/vtt/dice";
import { loadFight, type Fight } from "@/lib/vtt/fight";
import type { Fighter, SpellLater } from "@/lib/vtt/fighters";
import { spellOfAction } from "@/lib/vtt/spellActions";
import { SIZES, TOKEN_COLORS, freeSpot, type MapToken, type TokenSize } from "@/lib/vtt/map";
import { sheetOf } from "@/lib/vtt/party";
import { answerConcentration, rollConcentration, rollDeathSave, type ConcentrationResult } from "@/lib/vtt/saves";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const rng = (sides: number) => randomInt(1, sides + 1);
const fail = (error: string) => ({ ok: false as const, error });

/** How long a condition lasts in a fight, and the save that can end it early. */
const timerSchema = z.object({
  duration: z.enum(DURATIONS).default("removed"),
  save: z.object({ ability: z.enum(ABILITIES), dc: z.number().int().min(1).max(40) }).optional(),
});
type TimerChoice = z.infer<typeof timerSchema>;

/** A condition an attack or effect also gives (on a hit, or on a failed save). */
const riderSchema = timerSchema.extend({ condition: z.enum(CONDITION_IDS), repeat: z.boolean().optional() });

async function session(campaignId: string, mapId?: string): Promise<{ fight: Fight; user: { id: string; name: string } } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in again." };
  const fight = await loadFight(user.id, String(campaignId), mapId ? String(mapId) : undefined);
  if (!fight) return { error: "There's no map on the table to fight on." };
  return { fight, user };
}

/** The DM controls every token; a player only their own character's. */
const controls = (f: Fight, t: MapToken | undefined) => !!t && (f.isDm || (!!t.ownerId && t.ownerId === f.userId));

/** Post a line to the table's log. Lines about hidden tokens go to the DM only. */
async function post(f: Fight, user: { id: string; name: string }, text: string, extra: { rolls?: { label: string; roll: RollResult }[]; dmOnly?: boolean; kind?: "roll" | "system" } = {}) {
  await addEvent(f.campaign.id, { userId: user.id, name: user.name, kind: extra.kind ?? (extra.rolls?.length ? "roll" : "system"), text, ...(extra.rolls?.length ? { rolls: extra.rolls } : {}), ...(extra.dmOnly ? { to: "dm" } : {}) });
}

// ---- Mode -----------------------------------------------------------------------------------

export async function setMode(campaignId: string, mode: string): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in again.");
  const parsed = z.enum(COMBAT_MODES).safeParse(mode);
  if (!parsed.success) return fail("Pick a mode.");
  if (!(await setCombatMode(user.id, String(campaignId), parsed.data))) return fail("Only the DM can change how combat works.");
  await addEvent(String(campaignId), { userId: user.id, name: user.name, kind: "system", text: `Combat mode: ${MODE_LABELS[parsed.data].name}.` });
  return { ok: true };
}

// ---- Starting and ending --------------------------------------------------------------------

const entryFor = (f: Fighter, surprised: boolean): CombatEntry => ({
  tokenId: f.token.id,
  initiative: null,
  initMod: f.initMod,
  dex: f.dex,
  ...(surprised ? { surprised: true } : {}),
  ...(f.monster ? { group: f.monster.id } : {}),
});

/** Roll Initiative for monsters and NPCs (one roll per kind), DM-only lines. */
async function rollFoes(f: Fight, user: { id: string; name: string }, order: CombatEntry[], only?: Set<string>): Promise<CombatEntry[]> {
  const want = new Set(order.filter((e) => (!only || only.has(e.tokenId)) && e.initiative === null && f.fighter(e.tokenId)?.kind !== "pc").map((e) => e.tokenId));
  if (!want.size) return order;
  const { entries, rolls } = rollInitiatives(order, rng, want);
  if (rolls.length) {
    const names = (id: string) => {
      const e = order.find((x) => x.tokenId === id);
      const group = e?.group ? order.filter((x) => x.group === e.group && want.has(x.tokenId)).map((x) => f.fighter(x.tokenId)?.name) : [f.fighter(id)?.name];
      return group.filter(Boolean).join(", ");
    };
    await post(f, user, `Initiative: ${rolls.map((r) => `${names(r.tokenId)} ${r.roll.total}`).join(" · ")}`, { rolls: rolls.map((r) => ({ label: `${names(r.tokenId)} Initiative`, roll: r.roll })), dmOnly: true });
  }
  return entries;
}

/** Once everyone has Initiative, round 1 starts. */
function maybeBegin(order: CombatEntry[], round: number): { order: CombatEntry[]; round: number; turn: number; began: boolean } {
  const sorted = sortOrder(order);
  if (round > 0 || sorted.some((e) => e.initiative === null)) return { order: sorted, round, turn: 0, began: false };
  return { order: sorted, round: 1, turn: 0, began: true };
}

async function announceTurn(f: Fight, user: { id: string; name: string }, entry: CombatEntry | undefined, round: number) {
  if (!entry) return;
  const t = f.map.tokens.find((x) => x.id === entry.tokenId);
  const name = f.fighter(entry.tokenId)?.name ?? t?.name ?? "Someone";
  await post(f, user, `Round ${round}: ${name}'s turn.`, { dmOnly: !!t?.hidden });
  // A character's turn starts: action, Bonus Action, Reaction and movement come back on their sheet.
  const pc = f.fighter(entry.tokenId)?.pc;
  if (pc) await modifyPlay(pc.character.ownerId, pc.character.id, (p) => startTurn({ ...emptyPlay(), ...p }));
}

const startSchema = z.object({ mapId: z.string().max(40), tokenIds: z.array(z.string().max(40)).min(1).max(60), surprised: z.array(z.string().max(40)).max(60).default([]) });

/**
 * Start a fight with the chosen tokens. In the rolling modes, monsters' Initiative is rolled now
 * (one roll per kind of monster); characters roll their own from the tracker (or the DM rolls for them).
 */
export async function startCombat(campaignId: string, raw: unknown): Promise<Result> {
  const parsed = startSchema.safeParse(raw);
  if (!parsed.success) return fail("Pick who's in the fight.");
  const s = await session(campaignId, parsed.data.mapId);
  if ("error" in s) return fail(s.error);
  const { fight: f, user } = s;
  if (!f.isDm) return fail("Only the DM can start combat.");
  const surprised = new Set(parsed.data.surprised);
  let order = parsed.data.tokenIds.flatMap((id) => {
    const fi = f.fighter(id);
    return fi && !fi.out ? [entryFor(fi, surprised.has(id))] : [];
  });
  if (!order.length) return fail("Pick at least one token that can fight.");
  await post(f, user, `Combat begins! ${MODE_LABELS[f.campaign.combatMode].name} mode. Roll Initiative.`);
  if (appRolls(f.campaign.combatMode)) order = await rollFoes(f, user, order);
  const b = maybeBegin(order, 0);
  await beginCombat(f.campaign.id, f.mapId, b.order);
  if (b.began) {
    await updateCombat(f.campaign.id, (c) => ({ ...c, round: 1, turn: 0 }));
    await announceTurn(f, user, b.order[0], 1);
  }
  return { ok: true };
}

export async function endCombat(campaignId: string): Promise<Result> {
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  if (!s.fight.isDm) return fail("Only the DM can end combat.");
  await endCombatRecord(s.fight.campaign.id);
  await post(s.fight, s.user, "Combat is over.");
  return { ok: true };
}

/** Add tokens to the fight (late arrivals, summoned creatures). */
export async function joinCombat(campaignId: string, tokenIds: string[]): Promise<Result> {
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  const { fight: f, user } = s;
  if (!f.isDm) return fail("Only the DM can add to the fight.");
  if (!f.combat) return fail("There's no fight going on.");
  const ids = z.array(z.string().max(40)).max(60).safeParse(tokenIds);
  if (!ids.success) return fail("Pick tokens to add.");
  const fresh = ids.data.flatMap((id) => {
    const fi = f.fighter(id);
    return fi && !f.combat!.order.some((e) => e.tokenId === id) ? [entryFor(fi, false)] : [];
  });
  if (!fresh.length) return { ok: true };
  let rolled = fresh;
  if (appRolls(f.campaign.combatMode)) rolled = await rollFoes(f, user, [...f.combat.order, ...fresh], new Set(fresh.map((e) => e.tokenId))).then((all) => all.filter((e) => fresh.some((n) => n.tokenId === e.tokenId)));
  const saved = await updateCombat(f.campaign.id, (c) => {
    const current = c.order[c.turn]?.tokenId;
    const order = c.round > 0 ? sortOrder([...c.order, ...rolled]) : [...c.order, ...rolled];
    return { ...c, order, turn: Math.max(0, order.findIndex((e) => e.tokenId === current)) };
  });
  return saved ? { ok: true } : fail("The fight changed; try again.");
}

export async function leaveCombat(campaignId: string, tokenId: string): Promise<Result> {
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  if (!s.fight.isDm) return fail("Only the DM can take someone out of the fight.");
  const saved = await updateCombat(s.fight.campaign.id, (c) => {
    const idx = c.order.findIndex((e) => e.tokenId === tokenId);
    if (idx < 0) return null;
    const order = c.order.filter((e) => e.tokenId !== tokenId);
    const turn = idx < c.turn ? c.turn - 1 : Math.min(c.turn, Math.max(0, order.length - 1));
    return { ...c, order, turn };
  });
  return saved ? { ok: true } : fail("That token isn't in the fight.");
}

// ---- Initiative -----------------------------------------------------------------------------

/** Roll Initiative: a player for their own character; the DM for anyone still missing (or the ones named). */
export async function rollForInitiative(campaignId: string, tokenIds?: string[]): Promise<Result> {
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  const { fight: f, user } = s;
  if (!f.combat) return fail("There's no fight going on.");
  // Any mode: in By hand and Map and turns only, rolling here is a choice (or type a dice roll in).
  // Monsters of one kind share a roll: rolling for one rolls for its group.
  const groups = new Set(f.combat.order.filter((e) => e.group && tokenIds?.includes(e.tokenId)).map((e) => e.group));
  const missing = f.combat.order.filter((e) => e.initiative === null && (!tokenIds || tokenIds.includes(e.tokenId) || (!!e.group && groups.has(e.group))));
  const allowed = missing.filter((e) => controls(f, f.map.tokens.find((t) => t.id === e.tokenId)));
  if (!allowed.length) return fail(missing.length ? "You can roll only for your own character." : "Everyone has rolled Initiative.");
  const only = new Set(allowed.map((e) => e.tokenId));
  const advantage = Object.fromEntries(allowed.map((e) => [e.tokenId, !!f.fighter(e.tokenId)?.initAdvantage]));
  const { entries, rolls } = rollInitiatives(f.combat.order, rng, only, advantage);
  // Characters regain what rolling Initiative gives back (Superior Inspiration, Perfect Focus…).
  for (const r of rolls) {
    const pc = f.fighter(r.tokenId)?.pc;
    if (pc) await modifyPlay(pc.character.ownerId, pc.character.id, (p) => rollInitiative({ ...emptyPlay(), ...p }, pc.resources));
  }
  const pcRolls = rolls.filter((r) => f.fighter(r.tokenId)?.kind === "pc");
  const foeRolls = rolls.filter((r) => f.fighter(r.tokenId)?.kind !== "pc");
  if (pcRolls.length) await post(f, user, `Initiative: ${pcRolls.map((r) => `${f.fighter(r.tokenId)?.name} ${r.roll.total}`).join(" · ")}`, { rolls: pcRolls.map((r) => ({ label: `${f.fighter(r.tokenId)?.name} Initiative`, roll: r.roll })) });
  if (foeRolls.length) await post(f, user, `Initiative: ${foeRolls.map((r) => `${f.fighter(r.tokenId)?.name} ${r.roll.total}`).join(" · ")}`, { rolls: foeRolls.map((r) => ({ label: `${f.fighter(r.tokenId)?.name} Initiative`, roll: r.roll })), dmOnly: true });
  return finishInitiative(f, user, (c) => c.order.map((e) => entries.find((n) => n.tokenId === e.tokenId && n.initiative !== null && e.initiative === null) ?? e));
}

/** Type in an Initiative rolled by hand (any mode). */
export async function setInitiative(campaignId: string, tokenId: string, value: number): Promise<Result> {
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  const { fight: f, user } = s;
  if (!f.combat) return fail("There's no fight going on.");
  if (!controls(f, f.map.tokens.find((t) => t.id === tokenId))) return fail("You can set only your own character's Initiative.");
  if (!Number.isInteger(value) || value < -10 || value > 60) return fail("Initiative is a whole number.");
  return finishInitiative(f, user, (c) => c.order.map((e) => (e.tokenId === tokenId ? { ...e, initiative: value } : e)));
}

async function finishInitiative(f: Fight, user: { id: string; name: string }, change: (c: NonNullable<Fight["combat"]>) => CombatEntry[]): Promise<Result> {
  let began = false;
  const saved = await updateCombat(f.campaign.id, (c) => {
    const order = change(c);
    if (c.round > 0) {
      const current = c.order[c.turn]?.tokenId;
      const sorted = sortOrder(order);
      return { ...c, order: sorted, turn: Math.max(0, sorted.findIndex((e) => e.tokenId === current)) };
    }
    const b = maybeBegin(order, 0);
    began = b.began;
    return { ...c, order: b.order, round: b.round, turn: b.turn };
  });
  if (!saved) return fail("The fight changed; try again.");
  if (began) await announceTurn(f, user, saved.order[0], 1);
  return { ok: true };
}

/** Start round 1 even if some haven't rolled (they go last until they do). */
export async function beginRound(campaignId: string): Promise<Result> {
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  if (!s.fight.isDm) return fail("Only the DM can start the round.");
  const saved = await updateCombat(s.fight.campaign.id, (c) => (c.round > 0 ? null : { ...c, order: sortOrder(c.order), round: 1, turn: 0 }));
  if (!saved) return fail("The fight has already started.");
  await announceTurn(s.fight, s.user, saved.order[0], 1);
  return { ok: true };
}

/** The DM settles ties: move a creature up or down the order. */
export async function moveInOrder(campaignId: string, tokenId: string, dir: 1 | -1): Promise<Result> {
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  if (!s.fight.isDm) return fail("Only the DM can change the order.");
  const saved = await updateCombat(s.fight.campaign.id, (c) => {
    const i = c.order.findIndex((e) => e.tokenId === tokenId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= c.order.length) return null;
    const order = [...c.order];
    [order[i], order[j]] = [order[j], order[i]];
    const current = c.order[c.turn]?.tokenId;
    return { ...c, order, turn: Math.max(0, order.findIndex((e) => e.tokenId === current)) };
  });
  return saved ? { ok: true } : fail("Can't move it that way.");
}

// ---- Turns ----------------------------------------------------------------------------------

/** End the current turn: the DM, or the player whose turn it is. Creatures out of the fight are skipped. */
export async function nextTurn(campaignId: string, back = false): Promise<Result> {
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  const { fight: f, user } = s;
  const c = f.combat;
  if (!c || c.round === 0) return fail("The fight hasn't started yet.");
  const current = f.map.tokens.find((t) => t.id === c.order[c.turn]?.tokenId);
  if (!f.isDm && (back || !controls(f, current))) return fail("Only the DM or the creature whose turn it is can end the turn.");
  const outIds = new Set([...f.fighters.values()].filter((x) => x.out).map((x) => x.token.id));
  const saved = await updateCombat(f.campaign.id, (now) => {
    if (now.turn !== c.turn || now.round !== c.round) return null; // someone already moved on
    const next = advanceTurn(now.order, now.turn, now.round, (id) => outIds.has(id), back ? -1 : 1);
    // A creature's Reaction comes back at the start of its turn.
    const order = now.order.map((e, i) => (i === next.turn ? { ...e, reaction: false } : e));
    return { ...now, ...next, order };
  });
  if (!saved) return fail("The turn already moved on.");
  await announceTurn(f, user, saved.order[saved.turn], saved.round);
  if (!back) await turnChanged(f, user, c.order[c.turn]?.tokenId, saved.order[saved.turn]?.tokenId, saved.round);
  return { ok: true };
}

const conditionName = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

/** Put a condition on or take it off: a character's sheet or a monster's token. Returns whether it changed. */
async function setCondition(f: Fight, tokenId: string, condition: string, on: boolean): Promise<boolean> {
  const fi = f.fighter(tokenId);
  const id = z.enum(CONDITION_IDS).safeParse(condition);
  if (!fi || !id.success) return false;
  let changed = false;
  if (fi.pc) {
    await modifyPlay(fi.pc.character.ownerId, fi.pc.character.id, (p) => {
      const play: PlayState = { ...emptyPlay(), ...p };
      changed = play.conditions.includes(id.data) !== on;
      return changed ? toggleCondition(play, id.data) : null;
    });
  } else {
    await updateTokenWith(f.campaign.id, f.mapId, tokenId, (t) => {
      const list = t.conditions ?? [];
      changed = list.includes(id.data) !== on;
      if (!changed) return null;
      const next = on ? [...list, id.data] : list.filter((x) => x !== id.data);
      return { ...t, conditions: next.length ? next : undefined };
    });
  }
  return changed;
}

/**
 * What happens between turns: conditions whose time ran out end, creatures repeat their saves at the
 * end of their turn, a monster's spent Recharge abilities roll to come back and its Legendary Actions
 * return, Opportunity Attack prompts lapse, and a dying character rolls a Death Saving Throw.
 */
async function turnChanged(f: Fight, user: { id: string; name: string }, ended: string | undefined, started: string | undefined, round: number) {
  const c = await getCombat(f.campaign.id);
  if (!c) return;
  // Map and turns only: nothing runs between turns.
  if (f.campaign.combatMode === "free") return;
  const manual = f.campaign.combatMode === "manual";
  const hiddenOf = (id: string) => !!f.fighter(id)?.token.hidden;
  const { keep, expired, saves } = onTurnChange(c.timers, ended, started);
  const gone = new Set(expired.map((t) => t.id));
  for (const t of expired) {
    if (await setCondition(f, t.tokenId, t.condition, false)) await post(f, user, `${f.fighter(t.tokenId)?.name ?? "Someone"} is no longer ${conditionName(t.condition)}: its time ran out.`, { dmOnly: hiddenOf(t.tokenId) });
  }
  for (const t of saves) {
    const fi = f.fighter(t.tokenId);
    if (!fi || !t.save) continue;
    const what = `DC ${t.save.dc} ${ABILITY_NAMES[t.save.ability]} save to end ${conditionName(t.condition)}`;
    if (manual) {
      await post(f, user, `${fi.name} repeats the ${what} (end of its turn).`, { dmOnly: hiddenOf(t.tokenId) });
      continue;
    }
    const sit = saveSituation(t.save.ability, fi.conditions);
    const roll = sit.autoFail ? undefined : d20Roll(fi.saves[t.save.ability], sit.mode, rng, !!fi.pc && sheetOf(fi.pc.character, fi.pc.play).s.rerollOnes);
    const success = !!roll && roll.total >= t.save.dc;
    if (success) {
      gone.add(t.id);
      for (const other of keep) if (other.tokenId === t.tokenId && other.condition === t.condition) gone.add(other.id);
      await setCondition(f, t.tokenId, t.condition, false);
    }
    await post(f, user, `${fi.name} repeats the ${what}: ${roll ? roll.total : "automatic failure"}. ${success ? `No longer ${conditionName(t.condition)}.` : `Still ${conditionName(t.condition)}.`}`, { rolls: roll ? rollsOf(`${ABILITY_NAMES[t.save.ability]} save`, roll) : [], dmOnly: hiddenOf(t.tokenId) });
  }
  // A monster's turn starts: Recharge rolls (a d6 for each spent ability) and its Legendary Actions return.
  const fs = started ? f.fighter(started) : undefined;
  const track = started ? c.foes[started] : undefined;
  let foeNext: FoeTrack | undefined;
  if (fs?.monster && track) {
    const still: string[] = [];
    const parts: string[] = [];
    const rolls: { label: string; roll: RollResult }[] = [];
    for (const name of track.spent ?? []) {
      if (manual) {
        still.push(name);
        parts.push(`roll ${name}`);
        continue;
      }
      const need = rechargeOn(name) ?? 6;
      const roll = rollExpression("1d6", rng) as RollResult;
      rolls.push({ label: `Recharge ${name}`, roll });
      if (roll.total >= need) parts.push(`${name} recharges (${roll.total})`);
      else {
        still.push(name);
        parts.push(`${name} doesn't recharge (${roll.total})`);
      }
    }
    foeNext = { ...(still.length ? { spent: still } : {}), ...(track.lair ? { lair: true } : {}) };
    if (parts.length) await post(f, user, `${fs.name}: ${parts.join(", ")}.`, { rolls, dmOnly: true });
  }
  await updateCombat(f.campaign.id, (now) => ({
    ...now,
    // Timers added meanwhile stay; the ones that ran on take their new counts.
    timers: [...keep.filter((t) => !gone.has(t.id)), ...now.timers.filter((t) => !c.timers.some((o) => o.id === t.id))],
    prompts: [],
    foes: foeNext && started ? { ...now.foes, [started]: foeNext } : now.foes,
  }));
  // A dying character rolls a Death Saving Throw at the start of its turn (the app rolls it unless by hand).
  const pc = fs?.pc;
  if (pc && !manual) {
    const { maxHp } = sheetOf(pc.character, pc.play);
    const p = pc.play;
    if (!p.dead && !p.stable && (p.hp ?? maxHp) <= 0) await rollDeathFor(f.campaign.id, user, pc.character.ownerId, pc.character.id, { myTurn: true, round }, true);
  }
}

export async function toggleReaction(campaignId: string, tokenId: string): Promise<Result> {
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  if (!controls(s.fight, s.fight.map.tokens.find((t) => t.id === tokenId))) return fail("You can mark only your own Reaction.");
  const saved = await updateCombat(s.fight.campaign.id, (c) => ({ ...c, order: c.order.map((e) => (e.tokenId === tokenId ? { ...e, reaction: !e.reaction } : e)) }));
  if (!saved) return fail("There's no fight going on.");
  // A character's sheet shows the same Reaction.
  const pc = s.fight.fighter(tokenId)?.pc;
  const used = !!saved.order.find((e) => e.tokenId === tokenId)?.reaction;
  if (pc) await modifyPlay(pc.character.ownerId, pc.character.id, (p) => ({ ...emptyPlay(), ...p, turn: { ...p?.turn, reaction: used } }));
  return { ok: true };
}

// ---- The small sheet on the table -----------------------------------------------------------

const sheetSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("slot"), characterId: z.string().max(40), key: z.string().max(8), delta: z.union([z.literal(1), z.literal(-1)]) }),
  z.object({ op: z.literal("turn"), characterId: z.string().max(40), flag: z.enum(["action", "bonus", "reaction"]) }),
  z.object({ op: z.literal("inspiration"), characterId: z.string().max(40) }),
  /** Dash, Disengage or Dodge: each takes the Action. */
  z.object({ op: z.literal("act"), characterId: z.string().max(40), act: z.enum(["dash", "disengage", "dodge"]) }),
  /** A limited-use feature (Second Wind): spends a use and what it takes, and rolls its healing. */
  z.object({ op: z.literal("feature"), characterId: z.string().max(40), name: z.string().max(80) }),
]);

const ACT_TEXT = { dash: "takes the Dash action (double movement this turn)", disengage: "takes the Disengage action (no Opportunity Attacks this turn)", dodge: "takes the Dodge action (attacks against them have Disadvantage until their next turn)" } as const;

/** The player whose character it is (or the DM) may change it from the table. */
async function sheetAccess(campaignId: string, characterId: string) {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in again." };
  const campaign = await getCampaign(user.id, String(campaignId));
  if (!campaign) return { error: "You're not at this table." };
  const member = campaign.members.find((m) => m.characterId === characterId);
  if (!member) return { error: "That character isn't at this table." };
  if (member.userId !== user.id && campaign.dm.userId !== user.id) return { error: "You can change only your own character." };
  return { user, campaign, ownerId: member.userId };
}

/** Quick changes from the small sheet at the table: spell slots, what's used this turn, Heroic Inspiration. */
export async function changeSheet(campaignId: string, raw: unknown): Promise<Result> {
  const parsed = sheetSchema.safeParse(raw);
  if (!parsed.success) return fail("That change isn't valid.");
  const o = parsed.data;
  const access = await sheetAccess(campaignId, o.characterId);
  if ("error" in access) return fail(access.error!);
  const { campaign } = access;
  const member = { userId: access.ownerId };
  let reaction: boolean | undefined;
  // In a fight a player marks an Action or Bonus Action only on their turn, and each once (the DM may fix anything).
  const spot = access.campaign.dm.userId === access.user.id ? undefined : await fightSpot(campaign.id, o.characterId);
  let charName = "";
  let used: { name: string; heal?: { roll: RollResult; gained: number } } | undefined;
  const after = await guardedModify(member.userId, o.characterId, spot, (play, c) => {
    charName = c.name;
    used = undefined;
    if (o.op === "feature") {
      const { s, maxHp } = sheetOf(c, play);
      const feature = tableFeatures(s.resources, play).find((x) => x.name === o.name);
      const r = s.resources.find((x) => x.name === o.name);
      if (!feature || !r) return { error: "That feature isn't on your sheet." };
      if (feature.left <= 0) return { error: `No uses of ${feature.name} left.` };
      let next = spend(play, r.name, feature.uses);
      if (spot && feature.use) {
        const t = unwrap(spendTurn(next, feature.use, spot));
        if ("error" in t) return t;
        next = t;
      }
      used = { name: feature.name };
      if (feature.heal) {
        const roll = rollExpression(feature.heal, rng) as RollResult;
        const before = next.hp ?? maxHp;
        next = heal(next, Math.max(0, roll.total), maxHp);
        used.heal = { roll, gained: (next.hp ?? maxHp) - before };
      }
      return next;
    }
    if (o.op === "inspiration") return { ...play, heroicInspiration: !play.heroicInspiration };
    if (o.op === "act") {
      if (play.turn?.action) return { error: "You've already used your Action this turn." };
      const spent = spot ? unwrap(spendTurn(play, "action", spot)) : { ...play, turn: { ...play.turn, action: true } };
      if ("error" in spent) return spent;
      if (o.act === "dodge") return { ...spent, dodging: true };
      return { ...spent, turn: { ...spent.turn, [o.act]: true } };
    }
    if (o.op === "turn") {
      const on = !play.turn?.[o.flag];
      if (o.flag === "reaction") reaction = on;
      if (on && spot) return unwrap(spendTurn(play, o.flag, spot));
      return { ...play, turn: { ...play.turn, [o.flag]: on } };
    }
    const slot = sheetOf(c, play).s.spellSlots.find((k) => slotKey(k) === o.key);
    return slot ? spendSlot(play, o.key, slot.count, o.delta) : { error: "You don't have that spell slot." };
  });
  if ("error" in after) return fail(after.error);
  if (o.op === "act") await addEvent(campaign.id, { userId: access.user.id, name: access.user.name, kind: "system", text: `${charName} ${ACT_TEXT[o.act]}.` });
  const u = used as { name: string; heal?: { roll: RollResult; gained: number } } | undefined;
  if (u) {
    const text = u.heal ? `${charName} uses ${u.name} and regains ${u.heal.gained} HP (rolled ${u.heal.roll.total}).` : `${charName} uses ${u.name}.`;
    await addEvent(campaign.id, { userId: access.user.id, name: access.user.name, kind: u.heal ? "roll" : "system", text, ...(u.heal ? { rolls: rollsOf(u.name, u.heal.roll) } : {}) });
  }
  // Keep the combat tracker's Reaction in step.
  if (reaction !== undefined) {
    const combat = await getCombat(campaign.id);
    const map = combat ? await mapTokens(campaign.id, combat.mapId) : null;
    const token = map?.tokens.find((t) => t.characterId === o.characterId);
    if (token) await updateCombat(campaign.id, (c) => ({ ...c, order: c.order.map((e) => (e.tokenId === token.id ? { ...e, reaction } : e)) }));
  }
  return { ok: true };
}

// ---- Concentration and Death Saving Throws --------------------------------------------------

const rollsOf = (label: string, roll: RollResult) => [{ label, roll }];

/** Roll the Constitution save(s) owed to keep Concentration, or answer them by hand ("kept" or "lost"). */
export async function concentrationCheck(campaignId: string, characterId: string, answer: "roll" | "kept" | "lost" = "roll"): Promise<Result<{ text: string }>> {
  const a = z.enum(["roll", "kept", "lost"]).safeParse(answer);
  if (!a.success) return fail("Pick roll, kept or lost.");
  const access = await sheetAccess(campaignId, String(characterId));
  if ("error" in access) return fail(access.error!);
  let r: ConcentrationResult | null = null;
  let name = "";
  const after = await modifyPlay(access.ownerId, String(characterId), (p, c) => {
    const play: PlayState = { ...emptyPlay(), ...p };
    if (!play.concentration?.saves?.length) return null;
    name = c.name;
    if (a.data !== "roll") return answerConcentration(play, a.data === "kept");
    r = rollConcentration(sheetOf(c, play).s, play, rng);
    return r?.play ?? null;
  });
  if (!after || !name) return fail("No Concentration save is owed.");
  const res = r as ConcentrationResult | null;
  const event = { userId: access.user.id, name: access.user.name };
  let text: string;
  if (!res) text = `${name} ${a.data === "kept" ? "keeps" : "loses"} Concentration${a.data === "lost" ? "." : " (rolled at the table)."}`;
  else if (res.unbreakable) text = `${name} keeps Concentration on ${res.name}: damage can't break it.`;
  else text = `${name}'s Concentration on ${res.name}: ${res.checks.map((x) => `Constitution save ${x.roll.total} vs DC ${x.dc}`).join(", ")}. ${res.checks.some((x) => !x.success) ? "Concentration ends." : "Kept."}`;
  await addEvent(access.campaign.id, { ...event, kind: res?.checks.length ? "roll" : "system", text, ...(res?.checks.length ? { rolls: res.checks.map((x) => ({ label: `Concentration (DC ${x.dc})`, roll: x.roll })) } : {}) });
  return { ok: true, text };
}

const DEATH_WORDS = { success: "a success", failure: "a failure", "two failures": "two failures (a natural 1)", "regains 1 HP": "a 20: regains 1 HP and is back up!", stable: "a third success: Stable", dies: "the third failure: dies" } as const;

/**
 * A Death Saving Throw at 0 HP. In a fight a player rolls on their own turn, once per turn; the DM
 * may roll any time. In the rolling modes the app rolls it when the character's turn starts.
 */
export async function deathSaveRoll(campaignId: string, characterId: string): Promise<Result<{ text: string }>> {
  const access = await sheetAccess(campaignId, String(characterId));
  if ("error" in access) return fail(access.error!);
  const isDm = access.campaign.dm.userId === access.user.id;
  const spot = await fightSpot(access.campaign.id, String(characterId));
  const text = await rollDeathFor(access.campaign.id, { id: access.user.id, name: access.user.name }, access.ownerId, String(characterId), spot, isDm);
  return "error" in text ? fail(text.error) : { ok: true, text: text.text };
}

async function rollDeathFor(campaignId: string, user: { id: string; name: string }, ownerId: string, characterId: string, spot: FightSpot | undefined, isDm: boolean): Promise<{ text: string } | { error: string }> {
  let error = "";
  let res: ReturnType<typeof rollDeathSave> | null = null;
  let name = "";
  await modifyPlay(ownerId, characterId, (p, c) => {
    error = "";
    const play: PlayState = { ...emptyPlay(), ...p };
    const { s, maxHp } = sheetOf(c, play);
    name = c.name;
    if (play.dead) return (error = `${c.name} is dead.`), null;
    if (play.stable || (play.hp ?? maxHp) > 0) return (error = `${c.name} isn't dying.`), null;
    if (spot && !isDm) {
      if (!spot.myTurn) return (error = "Roll your Death Saving Throw at the start of your turn."), null;
      if (play.turn?.deathSave) return (error = "You've already rolled your Death Saving Throw this turn."), null;
    }
    res = rollDeathSave(s, play, maxHp, rng);
    return spot ? { ...res.play, turn: { ...res.play.turn, deathSave: true } } : res.play;
  });
  const r = res as ReturnType<typeof rollDeathSave> | null;
  if (!r) return { error: error || "Couldn't update the sheet." };
  const tally = r.outcome === "success" || r.outcome === "failure" || r.outcome === "two failures" ? ` (${r.play.deathSaves.successes} ✓ · ${r.play.deathSaves.failures} ✗)` : "";
  const text = `${name} rolls a Death Saving Throw: ${r.roll.total}${r.counts !== r.roll.total ? ` (counts as ${r.counts})` : ""}, ${DEATH_WORDS[r.outcome]}${tally}.`;
  await addEvent(campaignId, { userId: user.id, name: user.name, kind: "roll", text, rolls: rollsOf("Death Saving Throw", r.roll) });
  return { text };
}

// ---- Damage and healing ---------------------------------------------------------------------

/** Apply damage, healing or Temporary HP to a token: a character's sheet, or a monster's HP. */
async function applyTo(f: Fight, user: { id: string; name: string }, t: PendingTarget | { tokenId: string; name: string; amount: number; heal?: boolean; temp?: boolean; crit?: boolean }): Promise<{ ok: boolean; down?: boolean; error?: string; afterwards?: () => Promise<unknown> }> {
  const fi = f.fighter(t.tokenId);
  if (!fi) return { ok: false, error: "That token is gone." };
  const temp = "temp" in t && t.temp;
  if (fi.pc) {
    const { character } = fi.pc;
    // Damage while concentrating calls for a Constitution save: the app rolls it unless combat is by hand.
    let held: ConcentrationResult | null = null;
    const after = await modifyPlay(character.ownerId, character.id, (p, c) => {
      const play: PlayState = { ...emptyPlay(), ...p };
      const { maxHp, s } = sheetOf(c, play);
      if (temp) return setTempHp(play, Math.max(play.tempHp, t.amount));
      if (t.heal) return heal(play, t.amount, maxHp);
      const hurt = takeDamage(play, t.amount, maxHp, !!t.crit);
      // Map and turns only: no Concentration save is asked for either.
      if (f.campaign.combatMode === "free") return hurt.concentration?.saves ? { ...hurt, concentration: { ...hurt.concentration, saves: undefined } } : hurt;
      held = f.campaign.combatMode === "manual" ? null : rollConcentration(s, hurt, rng);
      return held?.play ?? hurt;
    });
    if (!after) return { ok: false, error: `Couldn't update ${fi.name}'s sheet.` };
    const r = held as ConcentrationResult | null;
    const owed = after.concentration?.saves?.[0];
    // Posted after the damage line by the caller.
    const afterwards = r
      ? () => postConcentration(f, user, fi, r)
      : owed
        ? () => post(f, user, `${fi.name} must make a DC ${owed} Constitution save to keep Concentration on ${after.concentration!.name}.`, { dmOnly: !!fi.token.hidden })
        : undefined;
    return { ok: true, down: after.hp === 0 || after.dead, afterwards };
  }
  let down = false;
  const saved = await updateTokenWith(f.campaign.id, f.mapId, t.tokenId, (tok) => {
    if (tok.maxHp === undefined) return null;
    const hp = tok.hp ?? tok.maxHp;
    if (temp) return { ...tok, tempHp: Math.max(tok.tempHp ?? 0, t.amount) };
    if (t.heal) return { ...tok, hp: Math.min(tok.maxHp, hp + t.amount) };
    const fromTemp = Math.min(tok.tempHp ?? 0, t.amount);
    const left = Math.max(0, hp - (t.amount - fromTemp));
    down = left === 0 && hp > 0;
    return { ...tok, tempHp: (tok.tempHp ?? 0) - fromTemp || undefined, hp: left };
  });
  if (!saved) return { ok: false, error: `${fi.name} has no Hit Points set. Set them on its token first.` };
  return { ok: true, down };
}

async function postConcentration(f: Fight, user: { id: string; name: string }, fi: Fighter, r: ConcentrationResult) {
  if (r.unbreakable) return post(f, user, `${fi.name} keeps Concentration on ${r.name}: damage can't break it.`, { dmOnly: !!fi.token.hidden });
  const lost = r.checks.some((x) => !x.success);
  const text = `${fi.name}'s Concentration on ${r.name}: ${r.checks.map((x) => `Constitution save ${x.roll.total} vs DC ${x.dc}`).join(", ")}. ${lost ? "Concentration ends." : "Kept."}`;
  await post(f, user, text, { rolls: r.checks.map((x) => ({ label: `Concentration (DC ${x.dc})`, roll: x.roll })), dmOnly: !!fi.token.hidden });
}

const hpSchema = z.object({ tokenId: z.string().max(40), kind: z.enum(["damage", "heal", "temp"]), amount: z.number().int().min(0).max(10000) });

/** Change HP by hand (every mode): the DM for anyone, a player for their own character. */
export async function adjustHp(campaignId: string, raw: unknown): Promise<Result> {
  const parsed = hpSchema.safeParse(raw);
  if (!parsed.success) return fail("Type a number of Hit Points.");
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  const { fight: f, user } = s;
  const { tokenId, kind, amount } = parsed.data;
  const t = f.map.tokens.find((x) => x.id === tokenId);
  if (!controls(f, t)) return fail("Only the DM can change other creatures' Hit Points.");
  const fi = f.fighter(tokenId)!;
  const r = await applyTo(f, user, { tokenId, name: fi.name, amount, heal: kind === "heal", temp: kind === "temp" });
  if (!r.ok) return fail(r.error ?? "That didn't work.");
  const what = kind === "heal" ? `regains ${amount} HP` : kind === "temp" ? `gets ${amount} Temporary HP` : `takes ${amount} damage`;
  await post(f, user, `${fi.name} ${what}${r.down ? fi.pc ? " and drops to 0 HP!" : " and is down!" : "."}`, { dmOnly: !!t?.hidden });
  await r.afterwards?.();
  return { ok: true };
}

/** Results waiting for the DM ("App rolls, DM confirms"); applied at once in Automatic mode. */
async function deliver(f: Fight, user: { id: string; name: string }, title: string, targets: PendingTarget[], hidden: boolean): Promise<string[]> {
  const real = targets.filter((t) => t.amount > 0 || t.heal);
  if (!real.length) return [];
  if (f.campaign.combatMode === "auto" || !f.combat) {
    const lines: string[] = [];
    const after: (() => Promise<unknown>)[] = [];
    for (const t of real) {
      const r = await applyTo(f, user, t);
      if (r.ok && r.down) lines.push(`${t.name} ${f.fighter(t.tokenId)?.pc ? "drops to 0 HP!" : "is down!"}`);
      if (!r.ok && r.error) lines.push(r.error);
      if (r.afterwards) after.push(r.afterwards);
    }
    if (lines.length) await post(f, user, lines.join(" "), { dmOnly: hidden });
    for (const then of after) await then();
    return lines;
  }
  const pending: PendingResult = { id: randomBytes(6).toString("hex"), at: new Date().toISOString(), title, targets: real };
  await updateCombat(f.campaign.id, (c) => ({ ...c, pending: [...c.pending, pending] }));
  return [];
}

const applySchema = z.object({ id: z.string().max(20), amounts: z.record(z.string().max(40), z.number().int().min(0).max(10000)).optional() });

/** The DM applies a waiting result, maybe with changed amounts. */
export async function applyPending(campaignId: string, raw: unknown): Promise<Result> {
  const parsed = applySchema.safeParse(raw);
  if (!parsed.success) return fail("That result isn't valid.");
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  const { fight: f, user } = s;
  if (!f.isDm) return fail("Only the DM applies results.");
  let taken: PendingResult | undefined;
  const saved = await updateCombat(f.campaign.id, (c) => {
    taken = c.pending.find((p) => p.id === parsed.data.id);
    return taken ? { ...c, pending: c.pending.filter((p) => p.id !== parsed.data.id) } : null;
  });
  if (!saved || !taken) return fail("That result was already handled.");
  const lines: string[] = [];
  const after: (() => Promise<unknown>)[] = [];
  for (const t of taken.targets) {
    const amount = parsed.data.amounts?.[t.tokenId] ?? t.amount;
    if (!amount) continue;
    const r = await applyTo(f, user, { ...t, amount });
    if (r.afterwards) after.push(r.afterwards);
    lines.push(r.ok ? `${t.name} ${t.heal ? `regains ${amount} HP` : `takes ${amount} damage`}${r.down ? (f.fighter(t.tokenId)?.pc ? " and drops to 0 HP!" : " and is down!") : ""}` : (r.error ?? `${t.name}: not applied`));
  }
  const hidden = taken.targets.every((t) => f.map.tokens.find((x) => x.id === t.tokenId)?.hidden);
  if (lines.length) await post(f, user, `${lines.join(". ")}.`, { dmOnly: hidden });
  for (const then of after) await then();
  return { ok: true };
}

export async function cancelPending(campaignId: string, id: string): Promise<Result> {
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  if (!s.fight.isDm) return fail("Only the DM handles results.");
  const saved = await updateCombat(s.fight.campaign.id, (c) => (c.pending.some((p) => p.id === id) ? { ...c, pending: c.pending.filter((p) => p.id !== id) } : null));
  return saved ? { ok: true } : fail("That result was already handled.");
}

// ---- Attacks --------------------------------------------------------------------------------

const attackSchema = z.object({
  attacker: z.string().max(40),
  attack: z.string().max(80),
  target: z.string().max(40),
  choice: z.enum(["advantage", "disadvantage"]).optional(),
  cover: z.union([z.literal(0), z.literal(2), z.literal(5)]).default(0),
  ignoreRange: z.boolean().default(false),
  /** What the attack takes in a fight: the Attack action unless a Bonus Action or Reaction is picked. */
  use: z.enum(["action", "bonus", "reaction"]).optional(),
  /** A condition the attack also gives on a hit (Grappled, Prone, Poisoned…). */
  onHit: riderSchema.optional(),
});

/** Dodging, while it can act and move. */
const dodgingIn = (f: Fight, x: Fighter) => (x.pc ? !!x.dodging : !!f.combat?.foes[x.token.id]?.dodging && !incapacitated(x.conditions));

const unwrap = (d: { play: PlayState } | { error: string }) => ("error" in d ? d : d.play);
/** The spell an attack or effect belongs to: "Chromatic Orb (Fire)" is Chromatic Orb. */
const spellNamed = (name: string) => SPELLS.find((s) => s.name === name) ?? SPELLS.find((s) => s.name === spellOfAction(name));

/**
 * In a fight, a player's character spends what an attack or effect takes (Action, attacks of the
 * Attack action, Bonus Action, Reaction), or is refused. The DM's rolls are never blocked.
 */
async function chargeTurn(f: Fight, fi: Fighter, what: { kind: "weapon" | "effect"; name: string; spell: boolean; later?: SpellLater }, use?: Use): Promise<string | undefined> {
  if (f.isDm || !fi.pc) return undefined;
  const { character } = fi.pc;
  const spot: FightSpot | undefined = await fightSpot(f.campaign.id, character.id);
  if (!spot) return undefined;
  const sp = what.spell ? spellNamed(what.name) : undefined;
  const r = await guardedModify(character.ownerId, character.id, spot, (p, c) => {
    // A spell's later use (Witch Bolt's bolt, moving Flaming Sphere): while it lasts, on a later turn.
    const later = what.later;
    if (later) {
      if (later.concentration && p.concentration?.name !== later.spell) return { error: `${later.spell} has ended: you're not concentrating on it.` };
      if (later.use === "free") return p;
      if (p.turn?.cast === later.spell) return { error: `That comes on your later turns, not the turn you cast ${later.spell}.` };
      return unwrap(spendTurn(p, later.use, spot));
    }
    if (sp) {
      if (sp.level > 0 && p.turn?.cast !== sp.name) return { error: `Cast ${sp.name} from the Spells tab first: it needs a spell slot.` };
      return unwrap(castInFight(p, sp, spot));
    }
    if (what.kind === "weapon") return unwrap(weaponAttack(p, spot, sheetOf(c, p).s.attacksPerAction, use));
    return unwrap(spendTurn(p, use ?? "action", spot));
  });
  return "error" in r ? r.error : undefined;
}

/** Roll an attack against a target (App rolls and Automatic modes). */
export async function attack(campaignId: string, raw: unknown): Promise<Result<{ summary: string }>> {
  const parsed = attackSchema.safeParse(raw);
  if (!parsed.success) return fail("Pick an attack and a target.");
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  const { fight: f, user } = s;
  if (!appRolls(f.campaign.combatMode)) return fail(`Combat is set to ${MODE_LABELS[f.campaign.combatMode].name}: roll in chat or with your dice and change HP on the tokens.`);
  const o = parsed.data;
  const a = f.fighter(o.attacker);
  const d = f.fighter(o.target);
  if (!a || !d) return fail("That token is gone.");
  if (!controls(f, a.token)) return fail("You can attack only with your own character.");
  if (a.token.id === d.token.id) return fail("Pick someone else to attack.");
  if (incapacitated(a.conditions)) return fail(`${a.name} can't take actions right now.`);
  const weapon = a.attacks.find((x) => x.name === o.attack);
  if (!weapon) return fail("That attack isn't on its sheet or stat block.");
  if (d.ac === undefined) return fail(`${d.name} has no AC set. Set it on its token first.`);
  const feet = tokenDistance(a.token, d.token);
  let how = attackAtDistance(weapon.reach, feet);
  if ("error" in how) {
    if (!o.ignoreRange) return fail(how.error);
    how = { kind: weapon.reach.reach !== undefined ? "melee" : "ranged" };
  }
  const refused = (await chargeTurn(f, a, { kind: "weapon", name: weapon.name, spell: !!spellNamed(weapon.name), later: weapon.later }, o.use)) ?? (await chargeFoe(f, a, weapon.name));
  if (refused) return fail(refused);
  // An attack off its own turn is a Reaction (an Opportunity Attack), unless it's a Legendary Action.
  const offTurn = !!f.combat && f.combat.round > 0 && f.combat.order.some((e) => e.tokenId === a.token.id) && f.combat.order[f.combat.turn]?.tokenId !== a.token.id;
  const legendary = a.monster?.rolls?.find((x) => x.name === weapon.name)?.section === "legendary";
  await usedReaction(f, a, d, o.use === "reaction" || (offTurn && !legendary));
  // A ranged attacker next to an enemy that can act has Disadvantage.
  const enemyAdjacent = how.kind === "ranged" && [...f.fighters.values()].some((x) => x.side !== a.side && !x.out && !x.token.hidden && x.token.id !== a.token.id && tokenDistance(a.token, x.token) <= 5 && !incapacitated(x.conditions));
  // Attacks against a creature taking the Dodge action have Disadvantage, unless it can't see the attacker.
  const dodge = dodgingIn(f, d) && !a.token.hidden;
  const extra = { ...(o.choice ? { [o.choice]: "chosen" } : {}), ...(dodge ? { disadvantage: o.choice === "disadvantage" ? "chosen; target is Dodging" : "target is Dodging" } : {}) };
  const sit = attackMode({ attacker: a.conditions, target: d.conditions, kind: how.kind, feet, long: "long" in how ? how.long : false, enemyAdjacent, extra });
  const r = resolveAttack({ bonus: weapon.bonus, ac: d.ac, cover: o.cover, mode: sit.mode, autoCrit: sit.autoCrit, critFrom: weapon.critFrom, damage: weapon.damage, conditional: weapon.conditional, rng });
  const taken = r.hit ? damageTaken(r.damage, d.defenses, true) : { total: 0, lines: [] };
  const acText = d.pc ? ` vs AC ${d.ac + o.cover}` : o.cover ? ` (cover +${o.cover})` : "";
  const verdict = r.crit ? "Critical Hit!" : r.hit ? "Hit." : r.natural === 1 ? "Natural 1: miss." : "Miss.";
  const dmg = r.hit ? ` ${r.damage.map((x) => `${x.amount} ${x.type}`).join(" + ")}${taken.lines.some((l) => l.includes("(")) ? ` → ${taken.total} after defenses` : ""}.` : "";
  const notes = [...sit.reasons.filter((x) => !x.endsWith("chosen")), ...(o.choice ? [`${o.choice === "advantage" ? "Advantage" : "Disadvantage"} chosen`] : []), ...r.notes];
  const summary = `${a.name} attacks ${d.name} with ${weapon.name}: ${r.total}${acText}. ${verdict}${dmg}${notes.length ? ` (${notes.join("; ")})` : ""}`;
  const rolls = [{ label: `${weapon.name} attack`, roll: r.roll }, ...r.damage.map((x) => ({ label: `${x.type} damage`, roll: x.roll }))];
  const hidden = !!a.token.hidden && !!d.token.hidden;
  const waiting = r.hit && taken.total > 0 && f.campaign.combatMode === "confirm" && f.combat ? " Waiting for the DM to apply the damage." : "";
  await post(f, user, summary + waiting, { rolls, dmOnly: hidden });
  if (r.hit) await deliver(f, user, `${a.name} → ${d.name} (${weapon.name}${r.crit ? ", critical" : ""})`, [{ tokenId: d.token.id, name: d.name, amount: taken.total, crit: r.crit, lines: taken.lines }], hidden);
  if (r.hit && o.onHit) await applyRider(f, user, d, o.onHit, hidden);
  return { ok: true, summary };
}

const manualAttackSchema = z.object({
  attacker: z.string().max(40),
  attack: z.string().max(80),
  /** No target: just roll to hit and damage. */
  target: z.string().max(40).optional(),
  choice: z.enum(["advantage", "disadvantage"]).optional(),
  cover: z.union([z.literal(0), z.literal(2), z.literal(5)]).default(0),
});

/**
 * By hand and Map and turns only: roll an attack into the chat. With a target it says Hit or Miss
 * against its AC (a monster's AC isn't shown to players) and rolls damage only on a hit, doubled on a
 * Critical Hit. Nothing is applied and no turn is spent: people change HP themselves.
 */
export async function manualAttack(campaignId: string, raw: unknown): Promise<Result<{ summary: string }>> {
  const parsed = manualAttackSchema.safeParse(raw);
  if (!parsed.success) return fail("Pick an attack.");
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  const { fight: f, user } = s;
  const o = parsed.data;
  const a = f.fighter(o.attacker);
  if (!a) return fail("That token is gone.");
  if (!controls(f, a.token)) return fail("You can attack only with your own character.");
  const weapon = a.attacks.find((x) => x.name === o.attack);
  if (!weapon) return fail("That attack isn't on its sheet or stat block.");
  const shown = weapon.name.replace(/\s*\(.*\)\s*$/, "");
  const d = o.target ? f.fighter(o.target) : undefined;
  if (o.target && !d) return fail("That token is gone.");
  if (d && d.token.id === a.token.id) return fail("Pick someone else to attack.");
  if (d && d.ac === undefined) return fail(`${d.name} has no AC set. Set it on its token, or roll with no target.`);

  if (!d) {
    const mode = o.choice ? ` ${o.choice === "advantage" ? "adv" : "dis"}` : "";
    const roll = rollExpression(`1d20${fmt(weapon.bonus)}${mode}`, rng) as RollResult;
    const d20 = roll.terms[0];
    const natural = d20.rolls[d20.kept.indexOf(true)];
    const crit = natural >= (weapon.critFrom ?? 20);
    const damage = rollDamage(weapon.damage, rng, crit);
    const summary = `${a.name} attacks with ${shown}: ${roll.total}${crit ? " (natural 20: Critical Hit if it hits)" : natural === 1 ? " (natural 1: miss)" : ""}. Damage if it hits: ${damage.map((x) => `${x.amount} ${x.type}`).join(" + ")}.`;
    await post(f, user, summary, { rolls: [{ label: `${shown} attack`, roll }, ...damage.map((x) => ({ label: `${x.type} damage`, roll: x.roll }))], dmOnly: !!a.token.hidden });
    return { ok: true, summary };
  }

  // Conditions, Prone, long range and a nearby enemy still count; the map's distance doesn't block.
  const feet = tokenDistance(a.token, d.token);
  const at = attackAtDistance(weapon.reach, feet);
  const how = "error" in at ? { kind: weapon.reach.reach !== undefined ? ("melee" as const) : ("ranged" as const), long: false } : { kind: at.kind, long: "long" in at ? at.long : false };
  const enemyAdjacent = how.kind === "ranged" && [...f.fighters.values()].some((x) => x.side !== a.side && !x.out && !x.token.hidden && x.token.id !== a.token.id && tokenDistance(a.token, x.token) <= 5 && !incapacitated(x.conditions));
  const sit = attackMode({ attacker: a.conditions, target: d.conditions, kind: how.kind, feet, long: how.long, enemyAdjacent, extra: o.choice ? { [o.choice]: "chosen" } : {} });
  const r = resolveAttack({ bonus: weapon.bonus, ac: d.ac!, cover: o.cover, mode: sit.mode, autoCrit: sit.autoCrit, critFrom: weapon.critFrom, damage: weapon.damage, conditional: weapon.conditional, rng });
  const acText = d.pc ? ` vs AC ${d.ac! + o.cover}` : o.cover ? ` (cover +${o.cover})` : "";
  const verdict = r.crit ? "Critical Hit!" : r.hit ? "Hit." : r.natural === 1 ? "Natural 1: miss." : "Miss.";
  const dmg = r.hit ? ` ${r.damage.map((x) => `${x.amount} ${x.type}`).join(" + ")} damage.` : "";
  const notes = [...sit.reasons.filter((x) => !x.endsWith("chosen")), ...(o.choice ? [`${o.choice === "advantage" ? "Advantage" : "Disadvantage"} chosen`] : []), ...("error" in at ? ["out of range on the map"] : []), ...r.notes];
  const summary = `${a.name} attacks ${d.name} with ${shown}: ${r.total}${acText}. ${verdict}${dmg}${notes.length ? ` (${notes.join("; ")})` : ""}`;
  const rolls = [{ label: `${shown} attack`, roll: r.roll }, ...r.damage.map((x) => ({ label: `${x.type} damage`, roll: x.roll }))];
  await post(f, user, summary, { rolls, dmOnly: !!a.token.hidden && !!d.token.hidden });
  return { ok: true, summary };
}

/**
 * An attack made with a Reaction (an Opportunity Attack) marks the Reaction used in the tracker; any
 * attack on the creature that provoked answers its Opportunity Attack prompt.
 */
async function usedReaction(f: Fight, a: Fighter, d: Fighter, reacting: boolean) {
  const c = f.combat;
  if (!c) return;
  const answered = c.prompts.some((p) => p.attacker === a.token.id && p.target === d.token.id);
  if (!reacting && !answered) return;
  await updateCombat(f.campaign.id, (now) => ({
    ...now,
    order: now.order.map((e) => (e.tokenId === a.token.id ? { ...e, reaction: true } : e)),
    // With its Reaction spent it can't take another Opportunity Attack before its turn.
    prompts: now.prompts.filter((p) => p.attacker !== a.token.id),
  }));
  if (a.pc) await modifyPlay(a.pc.character.ownerId, a.pc.character.id, (p) => ({ ...emptyPlay(), ...p, turn: { ...p?.turn, reaction: true } }));
}

/** Let an Opportunity Attack go by. */
export async function dismissPrompt(campaignId: string, id: string): Promise<Result> {
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  const p = s.fight.combat?.prompts.find((x) => x.id === id);
  if (!p) return { ok: true };
  if (!controls(s.fight, s.fight.map.tokens.find((t) => t.id === p.attacker))) return fail("That isn't yours to answer.");
  await updateCombat(s.fight.campaign.id, (c) => ({ ...c, prompts: c.prompts.filter((x) => x.id !== id) }));
  return { ok: true };
}

// ---- Saving throws --------------------------------------------------------------------------

const saveSchema = z.object({
  source: z.string().max(40).optional(),
  /** An action from the source's sheet or stat block… */
  action: z.string().max(80).optional(),
  /** …or one typed in (a spell, a trap). */
  custom: z.object({ name: z.string().trim().min(1).max(60), ability: z.enum(ABILITIES), dc: z.number().int().min(1).max(40), damage: z.array(damagePartSchema).max(4), half: z.boolean() }).optional(),
  targets: z.array(z.string().max(40)).min(1).max(40),
  advantage: z.array(z.string().max(40)).max(40).default([]),
  use: z.enum(["action", "bonus", "reaction"]).optional(),
  /** A condition each creature that fails also gets. */
  onFail: riderSchema.optional(),
});

/** Everyone targeted makes a saving throw; damage is rolled once (half on a success when the effect says so). */
export async function saveEffect(campaignId: string, raw: unknown): Promise<Result<{ summary: string }>> {
  const parsed = saveSchema.safeParse(raw);
  if (!parsed.success) return fail("Pick the effect and its targets.");
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  const { fight: f, user } = s;
  if (!appRolls(f.campaign.combatMode)) return fail(`Combat is set to ${MODE_LABELS[f.campaign.combatMode].name}: roll in chat or with your dice and change HP on the tokens.`);
  const o = parsed.data;
  const src = o.source ? f.fighter(o.source) : undefined;
  if (o.source && !src) return fail("That token is gone.");
  if (!f.isDm && (!src || !controls(f, src.token))) return fail("Use an effect from your own character.");
  let effect: { name: string; ability: (typeof ABILITIES)[number]; dc: number; damage: DamagePart[]; half: boolean; auto?: boolean; later?: SpellLater } | undefined;
  if (o.action && src) effect = src.saveActions.find((x) => x.name === o.action);
  else if (o.custom) effect = o.custom;
  if (!effect) return fail("Pick an effect, or type one in.");
  const targets = o.targets.flatMap((id) => {
    const t = f.fighter(id);
    return t && !t.out ? [t] : [];
  });
  if (!targets.length) return fail("Pick at least one target still in the fight.");
  if (src) {
    const refused = (await chargeTurn(f, src, { kind: "effect", name: effect.name, spell: !o.custom && !!spellNamed(effect.name), later: effect.later }, o.use)) ?? (o.custom ? undefined : await chargeFoe(f, src, effect.name));
    if (refused) return fail(refused);
  }
  const adv = new Set(o.advantage);
  const res = resolveSave({
    ability: effect.ability,
    dc: effect.dc,
    damage: effect.damage,
    half: effect.half,
    // Dodging gives Advantage on Dexterity saves.
    targets: targets.map((t) => ({ tokenId: t.token.id, name: t.name, mod: t.saves[effect!.ability], conditions: t.conditions, advantage: adv.has(t.token.id) || (effect!.ability === "dex" && dodgingIn(f, t)), defenses: t.defenses })),
    auto: effect.auto,
    rng,
  });
  const who = src ? `${src.name}: ` : "";
  const dmgText = res.damage.length ? ` ${res.damage.map((x) => `${x.amount} ${x.type}`).join(" + ")} damage${effect.half ? " (half on a success)" : ""}.` : "";
  const each = effect.auto
    ? res.outcomes.map((x) => `${x.name} takes ${x.damage}`).join(" · ")
    : res.outcomes.map((x) => `${x.name} ${x.roll ? x.roll.total : "auto-fail"} ${x.success ? "saves" : "fails"}${res.damage.length ? ` (${x.damage})` : ""}`).join(" · ");
  const summary = effect.auto ? `${who}${effect.name}.${dmgText} ${each}` : `${who}${effect.name}, DC ${effect.dc} ${ABILITY_NAMES[effect.ability]} save.${dmgText} ${each}`;
  const rolls = [...res.damage.map((x) => ({ label: `${effect!.name} ${x.type} damage`, roll: x.roll })), ...res.outcomes.flatMap((x) => (x.roll ? [{ label: `${x.name} ${ABILITY_NAMES[effect!.ability]} save`, roll: x.roll }] : []))];
  const hidden = targets.every((t) => t.token.hidden) && (!src || !!src.token.hidden);
  const waiting = res.outcomes.some((x) => x.damage > 0) && f.campaign.combatMode === "confirm" && f.combat ? " Waiting for the DM to apply the damage." : "";
  await post(f, user, summary + waiting, { rolls, dmOnly: hidden });
  await deliver(
    f,
    user,
    `${who}${effect.name}`,
    res.outcomes.map((x) => ({ tokenId: x.tokenId, name: x.name, amount: x.damage, lines: x.lines })),
    hidden,
  );
  // "Repeat the save": the same ability and DC at the end of each of its turns (no save to repeat when it just hits).
  const rider = o.onFail && (o.onFail.repeat && !effect.auto ? { ...o.onFail, save: { ability: effect.ability, dc: effect.dc } } : { ...o.onFail, repeat: false });
  if (rider) for (const x of res.outcomes) if (!x.success) await applyRider(f, user, f.fighter(x.tokenId)!, rider, hidden);
  return { ok: true, summary };
}

// ---- Tokens: monsters, HP, AC and conditions ------------------------------------------------

const monsterSchema = z.object({ mapId: z.string().max(40), monsterId: z.string().max(80), count: z.number().int().min(1).max(20), hidden: z.boolean().default(false), rollHp: z.boolean().default(false), near: z.object({ x: z.number(), y: z.number() }).optional() });

/** Put monsters from the SRD list on the map, numbered ("Goblin Warrior 1", "… 2"), with their HP and AC. */
export async function addMonsters(campaignId: string, raw: unknown): Promise<Result<{ added: number }>> {
  const parsed = monsterSchema.safeParse(raw);
  if (!parsed.success) return fail("Pick a monster and how many.");
  const s = await session(campaignId, parsed.data.mapId);
  if ("error" in s) return fail(s.error);
  const { fight: f } = s;
  if (!f.isDm) return fail("Only the DM adds monsters.");
  const m = getMonster(parsed.data.monsterId);
  if (!m) return fail("That monster isn't in the list.");
  const size = (SIZES as readonly string[]).find((x) => m.size.startsWith(x)) as TokenSize | undefined;
  const existing = f.map.tokens.filter((t) => t.monsterId === m.id).length;
  const color = TOKEN_COLORS[(f.map.tokens.length + existing) % TOKEN_COLORS.length];
  const placed = [...f.map.tokens];
  const from = parsed.data.near ? { x: Math.max(0, Math.round(parsed.data.near.x)), y: Math.max(0, Math.min(f.map.rows - 1, Math.round(parsed.data.near.y))) } : undefined;
  const fresh: Omit<MapToken, "id">[] = [];
  // The picture the DM set for this kind of monster, if any.
  const imageId = await monsterImageId(f.campaign.id, m.id);
  for (let i = 0; i < parsed.data.count; i++) {
    const hp = parsed.data.rollHp ? Math.max(1, (rollExpression(m.hpDice.replace(/\s+/g, ""), rng) as RollResult).total) : m.hp;
    const spot = freeSpot(placed, size ?? "Medium", f.map, from);
    const token: Omit<MapToken, "id"> = { name: `${m.name} ${existing + i + 1}`, size: size ?? "Medium", color, monsterId: m.id, hp, maxHp: hp, ac: m.ac, ...spot, ...(parsed.data.hidden ? { hidden: true } : {}), ...(imageId ? { imageId } : {}) };
    placed.push({ ...token, id: "" });
    fresh.push(token);
  }
  const made = await addTokens(f.campaign.id, f.mapId, fresh);
  if (!made) return fail("This map is full of tokens.");
  // Joining a fight in progress: they get Initiative too.
  if (f.combat && f.combat.mapId === f.mapId) await joinCombat(campaignId, made.map((t) => t.id));
  return { ok: true, added: made.length };
}

const statsSchema = z.object({ tokenId: z.string().max(40), hp: z.number().int().min(0).max(100000).optional(), maxHp: z.number().int().min(1).max(100000).optional(), ac: z.number().int().min(0).max(50).optional() });

/** The DM sets a monster's or NPC's HP and AC by hand. */
export async function setTokenStats(campaignId: string, raw: unknown): Promise<Result> {
  const parsed = statsSchema.safeParse(raw);
  if (!parsed.success) return fail("Type whole numbers.");
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  if (!s.fight.isDm) return fail("Only the DM sets these.");
  const { tokenId, hp, maxHp, ac } = parsed.data;
  if (s.fight.fighter(tokenId)?.pc) return fail("A character's HP and AC come from their sheet.");
  const saved = await updateTokenWith(s.fight.campaign.id, s.fight.mapId, tokenId, (t) => {
    const max = maxHp ?? t.maxHp;
    return { ...t, ...(max !== undefined ? { maxHp: max, hp: Math.min(max, hp ?? t.hp ?? max) } : {}), ...(ac !== undefined ? { ac } : {}) };
  });
  return saved ? { ok: true } : fail("That token is gone.");
}

/** Turn a condition on or off: on a character's sheet, or on a monster's token. */
export async function toggleTokenCondition(campaignId: string, tokenId: string, condition: string, rawTimer?: unknown): Promise<Result> {
  const c = z.enum(CONDITION_IDS).safeParse(condition);
  if (!c.success) return fail("That isn't a condition.");
  const timer = rawTimer === undefined ? undefined : timerSchema.safeParse(rawTimer);
  if (timer && !timer.success) return fail("Pick how long it lasts.");
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  const { fight: f, user } = s;
  const fi = f.fighter(tokenId);
  if (!fi || !controls(f, fi.token)) return fail("Only the DM can change other creatures' conditions.");
  let on = false;
  if (fi.pc) {
    const after = await modifyPlay(fi.pc.character.ownerId, fi.pc.character.id, (p) => toggleCondition({ ...emptyPlay(), ...p }, c.data));
    if (!after) return fail(`Couldn't update ${fi.name}'s sheet.`);
    on = after.conditions.includes(c.data);
  } else {
    const saved = await updateTokenWith(f.campaign.id, f.mapId, tokenId, (t) => {
      const list = t.conditions ?? [];
      on = !list.includes(c.data);
      const next = on ? [...list, c.data] : list.filter((x) => x !== c.data);
      return { ...t, conditions: next.length ? next : undefined };
    });
    if (!saved) return fail("That token is gone.");
  }
  // Map and turns only: conditions don't run out by themselves.
  const label = f.campaign.combatMode === "free" ? "" : on ? await addTimer(f, tokenId, c.data, timer?.data) : (await dropTimers(f, tokenId, c.data), "");
  await post(f, user, `${fi.name} ${on ? "is now" : "is no longer"} ${conditionName(c.data)}${label}.`, { dmOnly: !!fi.token.hidden });
  return { ok: true };
}

/** Start a condition's clock in a fight; returns the words for the log (" (until …)"). */
async function addTimer(f: Fight, tokenId: string, condition: string, choice: TimerChoice | undefined): Promise<string> {
  if (!choice || !f.combat || f.combat.round < 1) return "";
  const current = f.combat.order[f.combat.turn]?.tokenId;
  const t = makeTimer(randomBytes(5).toString("hex"), tokenId, condition, choice.duration, current, choice.save);
  if (!t) return "";
  await updateCombat(f.campaign.id, (c) => ({ ...c, timers: [...c.timers.filter((x) => !(x.tokenId === tokenId && x.condition === condition)), t] }));
  const parts = [...(choice.duration !== "removed" ? [DURATION_LABELS[choice.duration].toLowerCase()] : []), ...(choice.save ? [`DC ${choice.save.dc} ${ABILITY_NAMES[choice.save.ability]} save at the end of each of its turns`] : [])];
  return parts.length ? ` (${parts.join("; ")})` : "";
}

async function dropTimers(f: Fight, tokenId: string, condition: string) {
  if (!f.combat?.timers.some((t) => t.tokenId === tokenId && t.condition === condition)) return;
  await updateCombat(f.campaign.id, (c) => ({ ...c, timers: c.timers.filter((t) => !(t.tokenId === tokenId && t.condition === condition)) }));
}

async function applyRider(f: Fight, user: { id: string; name: string }, target: Fighter, rider: z.infer<typeof riderSchema>, hidden: boolean) {
  if (target.out) return;
  if (!(await setCondition(f, target.token.id, rider.condition, true))) return;
  const label = await addTimer(f, target.token.id, rider.condition, rider);
  await post(f, user, `${target.name} is now ${conditionName(rider.condition)}${label}.`, { dmOnly: hidden });
}

/**
 * A monster's limited actions in a fight: a Recharge ability can't be used again until it recharges,
 * and Legendary Actions come only after another creature's turn, as many as its uses allow.
 */
async function chargeFoe(f: Fight, fi: Fighter, actionName: string): Promise<string | undefined> {
  const m = fi.monster;
  const c = f.combat;
  if (!m || !c || c.round < 1 || !c.order.some((e) => e.tokenId === fi.token.id)) return undefined;
  const recharge = rechargeOn(actionName) !== undefined;
  const legendary = m.rolls?.find((r) => r.name === actionName)?.section === "legendary";
  if (!recharge && !legendary) return undefined;
  let error: string | undefined;
  await updateCombat(f.campaign.id, (now) => {
    error = undefined;
    const track = now.foes[fi.token.id] ?? {};
    const next: FoeTrack = { ...track };
    if (recharge) {
      if (track.spent?.includes(actionName)) return (error = `${actionName} hasn't recharged yet. It rolls at the start of ${fi.name}'s turn (the DM can mark it ready on the token).`), null;
      next.spent = [...(track.spent ?? []), actionName];
    }
    if (legendary) {
      if (now.order[now.turn]?.tokenId === fi.token.id) return (error = "Legendary Actions are taken right after another creature's turn, not on its own."), null;
      const max = legendaryMax(m, track);
      if ((track.legendary ?? 0) >= max) return (error = `${fi.name} has used all ${max} Legendary Actions until its next turn.`), null;
      const once = /can.t take this action again/i.test(m.legendary?.find((e) => e.name === actionName)?.text ?? "");
      if (once && track.legendaryTaken?.includes(actionName)) return (error = `${fi.name} can't take ${actionName} again until the start of its next turn.`), null;
      next.legendary = (track.legendary ?? 0) + 1;
      if (once) next.legendaryTaken = [...(track.legendaryTaken ?? []), actionName];
    }
    return { ...now, foes: { ...now.foes, [fi.token.id]: next } };
  });
  return error;
}

const legendaryMax = (m: { legendaryUses?: { uses: number; lair?: number } }, track: FoeTrack) => (track.lair ? (m.legendaryUses?.lair ?? m.legendaryUses?.uses) : m.legendaryUses?.uses) ?? 3;

const foeSchema = z.object({ tokenId: z.string().max(40), ready: z.string().max(80).optional(), spend: z.string().max(80).optional(), legendary: z.number().int().min(0).max(10).optional(), lair: z.boolean().optional(), dodging: z.boolean().optional() });

/** The DM fixes a monster's tracking: mark a Recharge ability ready or spent, set Legendary Actions used, in its lair. */
export async function setFoeTrack(campaignId: string, raw: unknown): Promise<Result> {
  const parsed = foeSchema.safeParse(raw);
  if (!parsed.success) return fail("That change isn't valid.");
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  if (!s.fight.isDm) return fail("Only the DM tracks monsters.");
  const o = parsed.data;
  const saved = await updateCombat(s.fight.campaign.id, (c) => {
    const t: FoeTrack = { ...c.foes[o.tokenId] };
    if (o.ready) t.spent = (t.spent ?? []).filter((x) => x !== o.ready);
    if (o.spend && !t.spent?.includes(o.spend)) t.spent = [...(t.spent ?? []), o.spend];
    if (o.legendary !== undefined) t.legendary = o.legendary;
    if (o.lair !== undefined) t.lair = o.lair || undefined;
    if (o.dodging !== undefined) t.dodging = o.dodging || undefined;
    return { ...c, foes: { ...c.foes, [o.tokenId]: t } };
  });
  return saved ? { ok: true } : fail("There's no fight going on.");
}

/** A d20 roll for a monster (ability check or save) from its stat block, by the DM. */
export async function monsterRoll(campaignId: string, tokenId: string, ability: string, kind: "check" | "save", hidden: boolean): Promise<Result> {
  const a = z.enum(ABILITIES).safeParse(ability);
  if (!a.success) return fail("Pick an ability.");
  const s = await session(campaignId);
  if ("error" in s) return fail(s.error);
  const { fight: f, user } = s;
  if (!f.isDm) return fail("Only the DM rolls for monsters.");
  const fi = f.fighter(tokenId);
  if (!fi || fi.pc) return fail("Pick a monster.");
  const mod = kind === "save" ? fi.saves[a.data] : Math.floor(((fi.monster?.scores[a.data] ?? 10) - 10) / 2);
  const roll = rollExpression(`1d20${fmt(mod)}`, rng) as RollResult;
  await post(f, user, `${fi.name}: ${ABILITY_NAMES[a.data]} ${kind} ${roll.total} (${describeRoll(roll)})`, { rolls: [{ label: `${ABILITY_NAMES[a.data]} ${kind}`, roll }], dmOnly: hidden || !!fi.token.hidden });
  return { ok: true };
}

const castSchema = z.object({
  characterId: z.string().max(40),
  spellId: z.string().max(80),
  /** The slot spent ("1".."9" or "pact"); "ritual" or "free" spends none. Cantrips spend none. */
  slot: z.string().max(8).optional(),
});

/** Cast a spell from the small sheet: spend the slot, start Concentration, and tell the table. */
export async function castSpell(campaignId: string, raw: unknown): Promise<Result<{ text: string }>> {
  const parsed = castSchema.safeParse(raw);
  if (!parsed.success) return fail("Pick a spell.");
  const o = parsed.data;
  const access = await sheetAccess(campaignId, o.characterId);
  if ("error" in access) return fail(access.error!);
  const spell = getSpell(o.spellId);
  if (!spell) return fail("That spell isn't known.");
  let how = "";
  let name = "";
  let upcast: number | undefined;
  // In a fight the casting time takes the Action, Bonus Action or Reaction, and one slot spell per turn.
  const spot = access.campaign.dm.userId === access.user.id ? undefined : await fightSpot(access.campaign.id, o.characterId);
  const after = await guardedModify(access.ownerId, o.characterId, spot, (start, c) => {
    name = c.name;
    let play = start;
    const { input, level, s } = sheetOf(c, play);
    const known = castableSpells(input, level, s.featureSpells).find((k) => k.id === spell.id);
    if (!known) return { error: `${spell.name} isn't one of ${c.name}'s prepared spells.` };
    if (spot) {
      // Each cast here is a new casting (not more rays of the last one), so it takes its time again.
      const turn = castInFight({ ...play, turn: { ...play.turn, cast: undefined } }, spell, spot, spell.level > 0 && o.slot === "ritual");
      if ("error" in turn) return turn;
      play = turn.play;
    }
    if (spell.level > 0) {
      if (o.slot === "ritual") {
        if (!spell.ritual) return { error: `${spell.name} can't be cast as a Ritual.` };
        how = " as a Ritual (10 minutes longer)";
      } else if (o.slot === "free") {
        if (!/without a slot|free cast/i.test(known.note ?? "")) return { error: `${spell.name} has no free casting. Pick a slot.` };
        how = " without a slot";
      } else {
        const slot = s.spellSlots.find((k) => slotKey(k) === o.slot);
        if (!slot || slot.level < spell.level) return { error: `Pick a slot of level ${spell.level} or higher.` };
        if ((play.slotsUsed[o.slot!] ?? 0) >= slot.count) return { error: `No level ${slot.level} slots left.` };
        play = spendSlot(play, o.slot!, slot.count, 1);
        how = slot.level > spell.level ? ` with a level ${slot.level} slot` : "";
        upcast = slot.level;
      }
      // Its damage at the table goes by the slot level used.
      play = { ...play, lastCast: { spell: spell.name, level: upcast ?? spell.level } };
    }
    if (spell.concentration) play = concentrate(play, spell.name, spell.id);
    return play;
  });
  if ("error" in after) return fail(after.error);
  const text = `${name} casts ${spell.name}${how}.${spell.concentration ? " Concentrating." : ""}`;
  await addEvent(access.campaign.id, { userId: access.user.id, name: access.user.name, kind: "system", text });
  return { ok: true, text };
}
