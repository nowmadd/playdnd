import { afterAll, describe, expect, it, vi } from "vitest";

// Live test of combat against the database in .env.local. Run with: npm run test:db
// Plays a short fight through the real server actions, signed in as the DM or a player.
const enabled = process.env.npm_lifecycle_event === "test:db";
if (enabled) process.loadEnvFile(".env.local");

const who = vi.hoisted(() => ({ current: null as { id: string; name: string } | null }));
vi.mock("@/lib/session", () => ({ getCurrentUser: async () => who.current }));
// Server actions refresh pages and redirect; outside Next there are none to refresh.
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const c = await import("@/lib/campaigns");
const { insertCharacter, removeCharacter, getPlayState, savePlayAt, modifyPlay } = await import("@/lib/characters");
const { emptyPlay } = await import("@/lib/character/play");
const mapActs = await import("@/app/campaigns/mapActions");
const { loadTable } = await import("@/lib/vtt/load");
const { getCombat } = await import("@/lib/combatStore");
const m = await import("@/lib/maps");
const a = await import("@/app/campaigns/combatActions");
const ca = await import("@/app/campaigns/actions");
const chars = await import("@/app/characters/actions");
const { getMongoClient } = await import("@/lib/db");
const { hero: validHero } = await import("@/lib/character/testing");
const lateJoiner = { ...validHero("fighter", { classSkills: ["perception", "survival"], classChoices: { fightingStyle: "defense" }, weaponMasteries: ["longsword", "greatsword", "longbow"] }), name: "Late Joiner" };

const tag = Date.now().toString(36);
const dm = { id: `itest-dm-${tag}`, name: "Dee Em" };
const ana = { id: `itest-ana-${tag}`, name: "Ana" };
const campaignsMade: string[] = [];
const charactersMade: [string, string][] = [];
const as = (u: typeof dm) => (who.current = u);

const hero = {
  name: "Fight Hero",
  classId: "fighter",
  backgroundId: "soldier",
  speciesId: "dwarf",
  size: "Medium" as const,
  scoreMethod: "standard" as const,
  baseScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
  backgroundBonus: { mode: "2-1" as const, plus2: "str" as const, plus1: "con" as const },
  classSkills: ["perception" as const, "survival" as const],
  speciesSkills: [],
  featSkills: [],
  classChoices: { fightingStyle: "defense" },
  languages: ["Dwarvish", "Giant"],
};

afterAll(async () => {
  if (!enabled) return;
  for (const id of campaignsMade) await c.deleteCampaign(dm.id, id);
  for (const [owner, id] of charactersMade) await removeCharacter(owner, id);
  await getMongoClient().close();
}, 30_000);

async function table() {
  const id = await c.createCampaign(dm, "Fight Table");
  campaignsMade.push(id);
  await c.joinCampaign(ana, (await c.getCampaign(dm.id, id))!.inviteCode!);
  const charId = await insertCharacter(ana.id, hero);
  charactersMade.push([ana.id, charId]);
  await c.setMemberCharacter(ana.id, id, charId);
  const mapId = (await m.createMap(id, "Arena", { cols: 12, rows: 10, cell: 70, offsetX: 0, offsetY: 0, showGrid: true }))!;
  await c.setActiveMap(dm.id, id, mapId);
  const [pc] = (await m.addTokens(id, mapId, [{ name: "Fight Hero", x: 2, y: 2, size: "Medium", color: "#2980b9", ownerId: ana.id, characterId: charId }]))!;
  return { id, charId, mapId, pc };
}

describe.skipIf(!enabled)("combat (live database)", { timeout: 60_000 }, () => {
  it("runs a fight: Initiative, attacks the DM confirms, automatic saves, and HP on the sheet", async () => {
    const { id, charId, mapId, pc } = await table();

    // Only the DM picks the mode.
    as(ana);
    expect((await a.setMode(id, "auto")).ok).toBe(false);
    as(dm);
    expect(await a.setMode(id, "confirm")).toEqual({ ok: true });
    expect((await c.getCampaign(dm.id, id))!.combatMode).toBe("confirm");

    // An SRD monster comes with its HP and AC; players see only how hurt it looks.
    expect(await a.addMonsters(id, { mapId, monsterId: "goblin-warrior", count: 1, near: { x: 3, y: 2 } })).toMatchObject({ ok: true, added: 1 });
    const gob = (await loadTable(dm.id, id))!.map!.tokens.find((t) => t.monsterId === "goblin-warrior")!;
    expect(gob).toMatchObject({ name: "Goblin Warrior 1", ac: 15 });
    expect(gob.maxHp).toBeGreaterThan(0);
    const anaGob = (await loadTable(ana.id, id))!.map!.tokens.find((t) => t.id === gob.id)!;
    expect(anaGob.hp).toBeUndefined();
    expect(anaGob.ac).toBeUndefined();
    expect(anaGob.health).toBe("unhurt");

    // Start: the goblin's Initiative is rolled; Ana rolls hers, and round 1 begins.
    as(ana);
    expect((await a.startCombat(id, { mapId, tokenIds: [pc.id, gob.id] })).ok).toBe(false);
    as(dm);
    expect(await a.startCombat(id, { mapId, tokenIds: [pc.id, gob.id] })).toEqual({ ok: true });
    let fight = (await getCombat(id))!;
    expect(fight.round).toBe(0);
    expect(fight.order.find((e) => e.tokenId === gob.id)!.initiative).not.toBeNull();
    expect(fight.order.find((e) => e.tokenId === pc.id)!.initiative).toBeNull();
    as(ana);
    expect(await a.rollForInitiative(id, [pc.id])).toEqual({ ok: true });
    fight = (await getCombat(id))!;
    expect(fight.round).toBe(1);
    expect(fight.order.every((e) => e.initiative !== null)).toBe(true);

    // Ana attacks until she hits; in "confirm" mode the damage waits for the DM.
    const weapon = (await loadTable(ana.id, id))!.party[0].attacks.find((x) => x.bonus !== undefined && !x.save)!;
    expect(weapon).toBeTruthy();
    // One attack per turn for a level 1 Fighter: the DM moves the turns round between tries.
    const toTurnOf = async (tokenId: string) => {
      const was = who.current;
      as(dm);
      for (let i = 0; i < 4 && (await getCombat(id))!.order[(await getCombat(id))!.turn].tokenId !== tokenId; i++) await a.nextTurn(id);
      who.current = was;
    };
    for (let i = 0; i < 40 && !(await getCombat(id))!.pending.length; i++) {
      await toTurnOf(pc.id);
      as(ana);
      const r = await a.attack(id, { attacker: pc.id, attack: weapon.name, target: gob.id, ignoreRange: true });
      expect(r.ok).toBe(true);
      if (!(await getCombat(id))!.pending.length) {
        // Missed: the Attack action is spent for this turn.
        expect(await a.attack(id, { attacker: pc.id, attack: weapon.name, target: gob.id, ignoreRange: true })).toMatchObject({ ok: false, error: expect.stringMatching(/Attack action/) });
        await toTurnOf(gob.id);
      }
    }
    fight = (await getCombat(id))!;
    expect(fight.pending).toHaveLength(1);
    expect((await m.getMap(id, mapId, dm.id, dm.id))!.tokens.find((t) => t.id === gob.id)!.hp).toBe(gob.maxHp); // not yet
    const log = (await loadTable(dm.id, id))!.events;
    expect(log.some((e) => e.rolls?.length && e.text.includes(weapon.name))).toBe(true);

    // Players can't apply results; the DM applies it with a changed amount.
    const waiting = fight.pending[0];
    expect((await a.applyPending(id, { id: waiting.id })).ok).toBe(false);
    as(dm);
    expect(await a.applyPending(id, { id: waiting.id, amounts: { [gob.id]: 1 } })).toEqual({ ok: true });
    expect((await m.getMap(id, mapId, dm.id, dm.id))!.tokens.find((t) => t.id === gob.id)!.hp).toBe(gob.maxHp! - 1);
    expect((await getCombat(id))!.pending).toHaveLength(0);
    expect((await loadTable(ana.id, id))!.map!.tokens.find((t) => t.id === gob.id)!.health).toBe("hurt");

    // Automatic mode: an effect with a saving throw hits Ana's sheet at once (DC 30 can't be made).
    expect(await a.setMode(id, "auto")).toEqual({ ok: true });
    const before = (await getPlayState(ana.id, charId))!;
    const r = await a.saveEffect(id, { source: gob.id, custom: { name: "Trap", ability: "dex", dc: 30, damage: [{ dice: "2", type: "Fire" }], half: true }, targets: [pc.id] });
    expect(r.ok).toBe(true);
    const after = (await getPlayState(ana.id, charId))!;
    expect(after.rev).toBeGreaterThan(before.rev);
    const maxHp = (await loadTable(ana.id, id))!.party[0].maxHp;
    expect(after.play!.hp).toBe((before.play?.hp ?? maxHp) - 2);

    // An open sheet that missed that change can't overwrite it.
    expect(await savePlayAt(ana.id, charId, { ...after.play!, hp: maxHp }, before.rev)).toBeNull();
    expect((await getPlayState(ana.id, charId))!.play!.hp).toBe(after.play!.hp);

    // Ana heals herself; she can't touch the goblin's HP.
    as(ana);
    expect(await a.adjustHp(id, { tokenId: pc.id, kind: "heal", amount: 2 })).toEqual({ ok: true });
    expect((await getPlayState(ana.id, charId))!.play!.hp).toBe(after.play!.hp! + 2);
    expect((await a.adjustHp(id, { tokenId: gob.id, kind: "damage", amount: 5 })).ok).toBe(false);

    // Conditions: the DM can set one on Ana's sheet or on the goblin.
    as(dm);
    expect(await a.toggleTokenCondition(id, pc.id, "prone")).toEqual({ ok: true });
    expect((await loadTable(dm.id, id))!.party[0].conditionIds).toContain("prone");
    expect(await a.toggleTokenCondition(id, gob.id, "poisoned")).toEqual({ ok: true });
    expect((await m.getMap(id, mapId, dm.id, dm.id))!.tokens.find((t) => t.id === gob.id)!.conditions).toEqual(["poisoned"]);

    // The small sheet: on a fresh turn, Ana marks her action and Reaction (the tracker follows) and Heroic Inspiration.
    as(dm);
    await a.nextTurn(id);
    await toTurnOf(pc.id);
    as(ana);
    expect(await a.changeSheet(id, { op: "turn", characterId: charId, flag: "action" })).toEqual({ ok: true });
    expect(await a.changeSheet(id, { op: "turn", characterId: charId, flag: "action" })).toEqual({ ok: true }); // tapping again undoes it
    expect(await a.changeSheet(id, { op: "turn", characterId: charId, flag: "action" })).toEqual({ ok: true });
    expect(await a.changeSheet(id, { op: "turn", characterId: charId, flag: "reaction" })).toEqual({ ok: true });
    expect(await a.changeSheet(id, { op: "inspiration", characterId: charId })).toEqual({ ok: true });
    const card = (await loadTable(ana.id, id))!.party[0];
    expect(card.turn).toMatchObject({ action: true, reaction: true });
    expect(card.heroicInspiration).toBe(true);
    expect((await getCombat(id))!.order.find((e) => e.tokenId === pc.id)!.reaction).toBe(true);
    expect((await a.changeSheet(id, { op: "slot", characterId: charId, key: "1", delta: 1 })).ok).toBe(false); // a level 1 Fighter has no slots
    as({ id: `itest-x-${tag}`, name: "X" });
    expect((await a.changeSheet(id, { op: "inspiration", characterId: charId })).ok).toBe(false);
    as(dm);

    // Turns go round; a full cycle is round 2.
    const start = (await getCombat(id))!;
    expect(await a.nextTurn(id)).toEqual({ ok: true });
    expect(await a.nextTurn(id)).toEqual({ ok: true });
    const later = (await getCombat(id))!;
    expect(later.round).toBe(start.round + 1);
    expect(later.turn).toBe(start.turn);

    // The DM drops the goblin to 0: it's out of the fight for players too.
    expect(await a.adjustHp(id, { tokenId: gob.id, kind: "damage", amount: 999 })).toEqual({ ok: true });
    expect((await loadTable(ana.id, id))!.map!.tokens.find((t) => t.id === gob.id)!.health).toBe("down");

    expect(await a.endCombat(id)).toEqual({ ok: true });
    expect(await getCombat(id)).toBeNull();
  });

  it("keeps hidden monsters and their rolls from players", async () => {
    const { id, mapId, pc } = await table();
    as(dm);
    expect((await a.addMonsters(id, { mapId, monsterId: "goblin-warrior", count: 2, hidden: true })).ok).toBe(true);
    const dmTokens = (await loadTable(dm.id, id))!.map!.tokens;
    expect(dmTokens.filter((t) => t.monsterId)).toHaveLength(2);
    expect((await loadTable(ana.id, id))!.map!.tokens.map((t) => t.id)).toEqual([pc.id]);

    await a.startCombat(id, { mapId, tokenIds: dmTokens.map((t) => t.id) });
    const dmState = (await loadTable(dm.id, id))!;
    const anaState = (await loadTable(ana.id, id))!;
    expect(dmState.combat!.order).toHaveLength(3);
    expect(anaState.combat!.order.map((o) => o.tokenId)).toEqual([pc.id]);
    // The two goblins share one Initiative roll, shown to the DM only.
    const ini = dmState.combat!.order.filter((o) => o.tokenId !== pc.id).map((o) => o.initiative);
    expect(ini[0]).toBe(ini[1]);
    expect(dmState.events.some((e) => e.text.startsWith("Initiative:"))).toBe(true);
    expect(anaState.events.some((e) => e.text.startsWith("Initiative:"))).toBe(false);
    expect(anaState.combat!.pending).toBeUndefined();
  });

  it("casts spells from the small sheet: slots, Rituals, Concentration and the log", async () => {
    const id = await c.createCampaign(dm, "Spell Table");
    campaignsMade.push(id);
    await c.joinCampaign(ana, (await c.getCampaign(dm.id, id))!.inviteCode!);
    const charId = await insertCharacter(ana.id, {
      ...hero,
      name: "Spell Hero",
      classId: "cleric",
      baseScores: { str: 10, dex: 13, con: 14, int: 8, wis: 15, cha: 12 },
      backgroundBonus: { mode: "2-1" as const, plus2: "wis" as const, plus1: "con" as const },
      classSkills: ["insight" as const, "medicine" as const],
      classChoices: { divineOrder: "protector" },
      spells: { cantrips: ["sacred-flame", "guidance", "thaumaturgy"], prepared: ["bless", "cure-wounds", "detect-magic", "shield-of-faith"] },
    });
    charactersMade.push([ana.id, charId]);
    await c.setMemberCharacter(ana.id, id, charId);

    const card = (await loadTable(ana.id, id))!.party[0];
    expect(card.spells.map((s) => s.id)).toEqual(expect.arrayContaining(["sacred-flame", "bless", "cure-wounds", "detect-magic"]));
    expect(card.slots).toEqual([{ key: "1", level: 1, count: 2, used: 0 }]);
    // Wisdom 15 + 2 = 17: +3, and Clerics are proficient in Wisdom and Charisma saves (+2 at level 1).
    expect(card.abilities.find((x) => x.ability === "wis")).toEqual({ ability: "wis", mod: 3, save: 5, proficient: true });
    expect(card.abilities.find((x) => x.ability === "str")).toMatchObject({ mod: 0, save: 0, proficient: false });

    as(ana);
    expect(await a.castSpell(id, { characterId: charId, spellId: "sacred-flame" })).toMatchObject({ ok: true });
    expect(await a.castSpell(id, { characterId: charId, spellId: "bless", slot: "1" })).toMatchObject({ ok: true, text: "Spell Hero casts Bless. Concentrating." });
    let after = (await loadTable(ana.id, id))!.party[0];
    expect(after.slots[0].used).toBe(1);
    expect(after.concentration).toBe("Bless");

    expect(await a.castSpell(id, { characterId: charId, spellId: "detect-magic", slot: "ritual" })).toMatchObject({ ok: true });
    expect((await a.castSpell(id, { characterId: charId, spellId: "cure-wounds", slot: "ritual" })).ok).toBe(false); // not a Ritual
    expect((await a.castSpell(id, { characterId: charId, spellId: "fireball", slot: "1" })).ok).toBe(false); // not prepared
    expect((await a.castSpell(id, { characterId: charId, spellId: "cure-wounds", slot: "2" })).ok).toBe(false); // no such slot
    expect(await a.castSpell(id, { characterId: charId, spellId: "cure-wounds", slot: "1" })).toMatchObject({ ok: true });
    expect((await a.castSpell(id, { characterId: charId, spellId: "cure-wounds", slot: "1" })).ok).toBe(false); // slots spent
    after = (await loadTable(ana.id, id))!.party[0];
    expect(after.slots[0].used).toBe(2);
    expect(after.concentration).toBe("Detect Magic"); // a new Concentration spell ends Bless
    expect((await loadTable(dm.id, id))!.events.some((e) => e.text === "Spell Hero casts Bless. Concentrating.")).toBe(true);

    as({ id: `itest-x-${tag}`, name: "X" });
    expect((await a.castSpell(id, { characterId: charId, spellId: "guidance" })).ok).toBe(false);
  });

  it("builds a character to the campaign's starting level, one level at a time", async () => {
    const id = await c.createCampaign(dm, "Level Table");
    campaignsMade.push(id);
    await c.joinCampaign(ana, (await c.getCampaign(dm.id, id))!.inviteCode!);

    as(ana);
    expect((await ca.setCampaignStart(id, 3, false)).ok).toBe(false); // only the DM
    as(dm);
    expect(await ca.setCampaignStart(id, 3, true)).toEqual({ ok: true });
    expect((await c.getCampaign(ana.id, id))).toMatchObject({ startLevel: 3, extraGold: true });

    // Saving the level 1 build goes on to level up (a redirect), and the character joins the table.
    as(ana);
    const redirected = await chars.saveCharacter(lateJoiner, undefined, { level: 1, campaignId: id }).catch((e: unknown) => e);
    expect(String((redirected as { digest?: string }).digest ?? JSON.stringify(redirected))).toMatch(/\/level-up/);
    const charId = (await c.getCampaign(ana.id, id))!.members.find((m) => m.userId === ana.id)!.characterId!;
    charactersMade.push([ana.id, charId]);
    const { getCharacter } = await import("@/lib/characters");
    expect((await getCharacter(ana.id, charId))!.build).toEqual({ targetLevel: 3, campaignId: id, extraGold: true });

    expect(await chars.levelUp(charId, { classId: "fighter" })).toEqual({ ok: true, next: `/characters/${charId}/level-up` });
    const done = await chars.levelUp(charId, { classId: "fighter", subclass: "champion" });
    expect(done).toMatchObject({ ok: true, next: `/campaigns/${id}` });
    const after = (await getCharacter(ana.id, charId))!;
    expect(after.level).toBe(3);
    expect(after.build).toBeUndefined();
    expect(after.play?.xp).toBe(900);
    // Extra money starts at level 5, so none here.
    expect(after.play?.gold).toBeUndefined();
    expect((await loadTable(dm.id, id))!.events.some((e) => e.text === "Late Joiner joins at level 3.")).toBe(true);

    // The DM can't bring a character into their own campaign this way.
    as(dm);
    expect(await chars.saveCharacter({ ...lateJoiner, name: "DM Pet" }, undefined, { level: 1, campaignId: id })).toMatchObject({ ok: false });
  });

  it("blocks what the turn rules don't allow during a fight, for players only", async () => {
    const { id, charId, mapId, pc } = await table();
    as(dm);
    await a.setMode(id, "auto");
    await a.addMonsters(id, { mapId, monsterId: "goblin-warrior", count: 1, near: { x: 3, y: 2 } });
    const gob = (await loadTable(dm.id, id))!.map!.tokens.find((t) => t.monsterId)!;
    await a.startCombat(id, { mapId, tokenIds: [pc.id, gob.id] });
    await a.setInitiative(id, pc.id, 5);
    await a.setInitiative(id, gob.id, 30); // the goblin goes first
    const fight = (await getCombat(id))!;
    expect(fight.order[fight.turn].tokenId).toBe(gob.id);
    const weapon = (await loadTable(ana.id, id))!.party[0].attacks.find((x) => x.bonus !== undefined && !x.save)!;

    // The goblin's turn: Ana can't take actions or move, but can make one Opportunity Attack (her Reaction).
    as(ana);
    expect(await a.changeSheet(id, { op: "turn", characterId: charId, flag: "action" })).toMatchObject({ ok: false, error: expect.stringMatching(/isn't your turn/) });
    expect(await m.getMap(id, mapId, dm.id, dm.id)).toBeTruthy();
    const { moveTokenTo } = await import("@/app/campaigns/mapActions");
    expect(await moveTokenTo(id, mapId, pc.id, 4, 2)).toMatchObject({ ok: false, error: expect.stringMatching(/your turn/) });
    expect((await a.attack(id, { attacker: pc.id, attack: weapon.name, target: gob.id, ignoreRange: true })).ok).toBe(true);
    expect((await loadTable(ana.id, id))!.party[0].turn.reaction).toBe(true);
    expect(await a.attack(id, { attacker: pc.id, attack: weapon.name, target: gob.id, ignoreRange: true })).toMatchObject({ ok: false, error: expect.stringMatching(/already used your Reaction/) });

    // The full sheet can't sneak it in either: it gets the saved state back.
    const now = (await getPlayState(ana.id, charId))!;
    const sneaky = await chars.savePlay(charId, { ...now.play, turn: { ...now.play!.turn, action: true } }, now.rev);
    expect(sneaky).toMatchObject({ ok: false, error: expect.stringMatching(/isn't your turn/), blocked: { rev: now.rev } });
    const maxHp = (await loadTable(ana.id, id))!.party[0].maxHp;
    expect(await chars.savePlay(charId, { ...now.play, hp: maxHp + 5 }, now.rev)).toMatchObject({ ok: false, error: expect.stringMatching(/maximum/) });

    // The DM isn't held to it.
    as(dm);
    expect((await a.changeSheet(id, { op: "turn", characterId: charId, flag: "action" })).ok).toBe(true);
    expect((await a.changeSheet(id, { op: "turn", characterId: charId, flag: "action" })).ok).toBe(true);

    // Ana's turn: everything comes back; she moves up to her Speed and no further.
    await a.nextTurn(id);
    as(ana);
    const speed = (await loadTable(ana.id, id))!.party[0].speed;
    const squares = speed / 5;
    expect((await moveTokenTo(id, mapId, pc.id, 2, 2 + squares)).ok).toBe(true);
    expect((await loadTable(ana.id, id))!.party[0].movementLeft).toBe(0);
    expect(await moveTokenTo(id, mapId, pc.id, 3, 2 + squares)).toMatchObject({ ok: false, error: expect.stringMatching(/only 0 ft/) });
    expect((await m.getMap(id, mapId, dm.id, dm.id))!.tokens.find((t) => t.id === pc.id)).toMatchObject({ x: 2, y: 2 + squares });
    // One Attack action: one attack at level 1, and the Bonus Action is still there for an off-hand attack.
    expect((await a.attack(id, { attacker: pc.id, attack: weapon.name, target: gob.id, ignoreRange: true })).ok).toBe(true);
    expect((await a.attack(id, { attacker: pc.id, attack: weapon.name, target: gob.id, ignoreRange: true })).ok).toBe(false);
    expect((await a.attack(id, { attacker: pc.id, attack: weapon.name, target: gob.id, ignoreRange: true, use: "bonus" })).ok).toBe(true);
    expect((await a.attack(id, { attacker: pc.id, attack: weapon.name, target: gob.id, ignoreRange: true, use: "bonus" })).ok).toBe(false);
  });

  it("covers the combat gaps: Concentration, Death Saves, timed conditions, Recharge and Legendary Actions, Opportunity Attacks", async () => {
    const { id, charId, mapId, pc } = await table();
    as(dm);
    await a.setMode(id, "auto");
    await a.addMonsters(id, { mapId, monsterId: "goblin-warrior", count: 1, near: { x: 3, y: 2 } });
    await a.addMonsters(id, { mapId, monsterId: "adult-black-dragon", count: 1, near: { x: 8, y: 6 } });
    const tokens = (await loadTable(dm.id, id))!.map!.tokens;
    const gob = tokens.find((t) => t.monsterId === "goblin-warrior")!;
    const dragon = tokens.find((t) => t.monsterId === "adult-black-dragon")!;
    expect(gob).toMatchObject({ x: 3, y: 2 });
    await a.startCombat(id, { mapId, tokenIds: [pc.id, gob.id, dragon.id] });
    as(ana);
    await a.rollForInitiative(id, [pc.id]);
    expect((await getCombat(id))!.round).toBe(1);
    const toTurnOf = async (tokenId: string) => {
      const was = who.current;
      as(dm);
      for (let i = 0; i < 5 && (await getCombat(id))!.order[(await getCombat(id))!.turn].tokenId !== tokenId; i++) await a.nextTurn(id);
      who.current = was;
    };
    const play = async () => ({ ...emptyPlay(), ...(await getPlayState(ana.id, charId))!.play });
    const setPlay = (change: (p: ReturnType<typeof emptyPlay>) => ReturnType<typeof emptyPlay>) => modifyPlay(ana.id, charId, (p) => change({ ...emptyPlay(), ...p }));
    const log = async () => (await loadTable(dm.id, id))!.events.map((e) => e.text);

    // Concentration: damage makes the app roll the Constitution save at once.
    await setPlay((p) => ({ ...p, concentration: { id: "bless", name: "Bless" } }));
    as(dm);
    expect(await a.adjustHp(id, { tokenId: pc.id, kind: "damage", amount: 2 })).toEqual({ ok: true });
    expect((await play()).concentration?.saves).toBeUndefined();
    expect((await log()).some((t) => /Concentration on Bless: Constitution save \d+ vs DC 10/.test(t))).toBe(true);
    // By hand: the save is owed and shown on the small sheet; the player answers it.
    await a.setMode(id, "manual");
    await setPlay((p) => ({ ...p, concentration: { id: "bless", name: "Bless" } }));
    await a.adjustHp(id, { tokenId: pc.id, kind: "damage", amount: 2 });
    expect((await play()).concentration?.saves).toEqual([10]);
    expect((await loadTable(ana.id, id))!.party[0].concentrationSave).toBe(10);
    as(ana);
    expect(await a.concentrationCheck(id, charId, "kept")).toMatchObject({ ok: true });
    expect((await play()).concentration).toEqual({ id: "bless", name: "Bless" });
    as(dm);
    await a.setMode(id, "auto");

    // A condition "until the end of its next turn" ends by itself; one with a repeat save gets rolled.
    await toTurnOf(pc.id);
    expect(await a.toggleTokenCondition(id, gob.id, "frightened", { duration: "endOfNext" })).toEqual({ ok: true });
    expect((await getCombat(id))!.timers).toHaveLength(1);
    expect((await loadTable(ana.id, id))!.combat!.timers[0]).toMatchObject({ tokenId: gob.id, condition: "frightened" });
    await toTurnOf(gob.id);
    expect((await m.getMap(id, mapId, dm.id, dm.id))!.tokens.find((t) => t.id === gob.id)!.conditions).toEqual(["frightened"]);
    await a.toggleTokenCondition(id, gob.id, "poisoned", { duration: "removed", save: { ability: "con", dc: 1 } });
    await a.nextTurn(id); // the goblin's turn ends
    const gobNow = (await m.getMap(id, mapId, dm.id, dm.id))!.tokens.find((t) => t.id === gob.id)!;
    expect(gobNow.conditions ?? []).not.toContain("frightened");
    expect((await log()).some((t) => t.includes("no longer Frightened: its time ran out"))).toBe(true);
    expect((await log()).some((t) => t.includes("repeats the DC 1 Constitution save to end Poisoned"))).toBe(true);

    // Recharge: once used, the breath waits for a 5–6 at the start of the dragon's turn.
    await toTurnOf(pc.id);
    const breath = "Acid Breath (Recharge 5–6)";
    expect(await a.saveEffect(id, { source: dragon.id, action: breath, targets: [dragon.id] })).toMatchObject({ ok: true });
    expect(await a.saveEffect(id, { source: dragon.id, action: breath, targets: [dragon.id] })).toMatchObject({ ok: false, error: expect.stringMatching(/hasn't recharged/) });
    expect((await loadTable(dm.id, id))!.combat!.foes![dragon.id].spent).toEqual([breath]);
    expect((await loadTable(ana.id, id))!.combat!.foes).toBeUndefined();
    expect(await a.setFoeTrack(id, { tokenId: dragon.id, ready: breath })).toEqual({ ok: true });
    expect((await a.saveEffect(id, { source: dragon.id, action: breath, targets: [dragon.id] })).ok).toBe(true);

    // Legendary Actions: not on its own turn, this one not twice before its next turn, and they return then.
    expect((await a.saveEffect(id, { source: dragon.id, action: "Cloud of Insects", targets: [dragon.id] })).ok).toBe(true);
    expect(await a.saveEffect(id, { source: dragon.id, action: "Cloud of Insects", targets: [dragon.id] })).toMatchObject({ ok: false, error: expect.stringMatching(/can't take Cloud of Insects again/) });
    expect((await getCombat(id))!.foes[dragon.id]).toMatchObject({ legendary: 1, legendaryTaken: ["Cloud of Insects"] });
    await toTurnOf(dragon.id);
    const track = (await getCombat(id))!.foes[dragon.id];
    expect(track.legendary).toBeUndefined();
    expect((await log()).some((t) => t.includes("Acid Breath (Recharge 5–6)") && /recharges|doesn't recharge/.test(t))).toBe(true);
    expect(await a.saveEffect(id, { source: dragon.id, action: "Cloud of Insects", targets: [dragon.id] })).toMatchObject({ ok: false, error: expect.stringMatching(/not on its own/) });

    // Death Saving Throws: rolled for a dying character when its turn starts, once per turn.
    await setPlay((p) => ({ ...p, hp: 0, stable: false, deathSaves: { successes: 0, failures: 0 } }));
    await toTurnOf(pc.id);
    expect((await log()).some((t) => t.includes("rolls a Death Saving Throw"))).toBe(true);
    const after = await play();
    expect(after.deathSaves.successes + after.deathSaves.failures > 0 || after.hp === 1).toBe(true);
    as(ana);
    expect((await a.deathSaveRoll(id, charId)).ok).toBe(false);

    // Opportunity Attacks: leaving the goblin's reach asks the DM; attacking answers it and spends its Reaction.
    await setPlay((p) => ({ ...p, hp: undefined, stable: false, dead: false, deathSaves: { successes: 0, failures: 0 } }));
    expect((await mapActs.moveTokenTo(id, mapId, pc.id, 0, 2)).ok).toBe(true);
    let fight = (await getCombat(id))!;
    expect(fight.prompts).toMatchObject([{ attacker: gob.id, target: pc.id }]);
    expect((await loadTable(ana.id, id))!.combat!.prompts).toHaveLength(0);
    as(dm);
    expect((await a.attack(id, { attacker: gob.id, attack: "Scimitar", target: pc.id, ignoreRange: true })).ok).toBe(true);
    fight = (await getCombat(id))!;
    expect(fight.prompts).toHaveLength(0);
    expect(fight.order.find((e) => e.tokenId === gob.id)!.reaction).toBe(true);

    // Disengage (from the small sheet) means no prompt; it takes the Action.
    await toTurnOf(pc.id);
    await setPlay((p) => ({ ...p, hp: undefined, stable: false, dead: false, deathSaves: { successes: 0, failures: 0 } }));
    as(ana);
    expect(await a.changeSheet(id, { op: "act", characterId: charId, act: "disengage" })).toEqual({ ok: true });
    expect((await play()).turn).toMatchObject({ action: true, disengage: true });
    expect((await a.changeSheet(id, { op: "act", characterId: charId, act: "dodge" })).ok).toBe(false);
    expect((await mapActs.moveTokenTo(id, mapId, pc.id, 2, 2)).ok).toBe(true);
    expect((await mapActs.moveTokenTo(id, mapId, pc.id, 1, 2)).ok).toBe(true);
    expect((await getCombat(id))!.prompts).toHaveLength(0);
  });
});
