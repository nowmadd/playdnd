import { afterAll, describe, expect, it } from "vitest";

// Live test against the database in .env.local. Run with: npm run test:db
// Uses throwaway user ids and deletes everything it creates.
const enabled = process.env.npm_lifecycle_event === "test:db";
if (enabled) process.loadEnvFile(".env.local");
const c = await import("@/lib/campaigns");
const { insertCharacter, removeCharacter, getTableCharacters } = await import("@/lib/characters");
const { loadTable } = await import("@/lib/vtt/load");
const m = await import("@/lib/maps");
const { getMongoClient } = await import("@/lib/db");

const tag = Date.now().toString(36);
const dm = { id: `itest-dm-${tag}`, name: "Dee Em" };
const ana = { id: `itest-ana-${tag}`, name: "Ana" };
const bo = { id: `itest-bo-${tag}`, name: "Bo" };
const campaignsMade: string[] = [];
const charactersMade: [string, string][] = [];

const hero = {
  name: "Table Hero",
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

describe.skipIf(!enabled)("campaigns (live database)", { timeout: 30_000 }, () => {
  it("joins by invite, keeps outsiders out, and filters whispers", async () => {
    const id = await c.createCampaign(dm, "Test Table");
    campaignsMade.push(id);
    const dmView = await c.getCampaign(dm.id, id);
    expect(dmView?.inviteCode).toBeTruthy();
    const code = dmView!.inviteCode!;

    expect(await c.getCampaign(ana.id, id)).toBeNull();
    expect(await c.joinCampaign(ana, code)).toEqual({ ok: true, id });
    expect(await c.joinCampaign(ana, code)).toEqual({ ok: true, id }); // twice joins once
    const anaView = await c.getCampaign(ana.id, id);
    expect(anaView?.members.map((m) => m.userId)).toEqual([ana.id]);
    expect(anaView?.inviteCode).toBeUndefined(); // only the DM sees the code

    await c.addEvent(id, { userId: ana.id, name: ana.name, kind: "chat", text: "secret plan", to: "dm" });
    await c.addEvent(id, { userId: dm.id, name: dm.name, kind: "chat", text: "hello all" });
    await c.addEvent(id, { userId: dm.id, name: dm.name, kind: "roll", text: "1d20 [7]", to: "dm" });
    const forDm = (await c.listEvents(id, dm.id, dm.id)).map((e) => e.text);
    expect(forDm).toEqual(expect.arrayContaining(["secret plan", "hello all", "1d20 [7]"]));
    const forAna = (await c.listEvents(id, ana.id, dm.id)).map((e) => e.text);
    expect(forAna).toContain("secret plan");
    expect(forAna).toContain("hello all");
    expect(forAna).not.toContain("1d20 [7]");

    expect(await c.joinCampaign(bo, code)).toEqual({ ok: true, id });
    expect((await c.listEvents(id, bo.id, dm.id)).map((e) => e.text)).not.toContain("secret plan");

    // A new link stops the old one.
    expect(await c.resetInvite(ana.id, id)).toBe(false);
    expect(await c.resetInvite(dm.id, id)).toBe(true);
    await c.leaveCampaign(bo, id);
    expect((await c.joinCampaign(bo, code)).ok).toBe(false);

    expect(await c.removeMember(ana, id, ana.id)).toBe(false); // only the DM removes
    expect(await c.removeMember(dm, id, ana.id)).toBe(true);
    expect(await c.getCampaign(ana.id, id)).toBeNull();
  });

  it("shows a member's character on the table, and only their own", async () => {
    const id = await c.createCampaign(dm, "Party Table");
    campaignsMade.push(id);
    const code = (await c.getCampaign(dm.id, id))!.inviteCode!;
    await c.joinCampaign(ana, code);
    const charId = await insertCharacter(ana.id, hero);
    charactersMade.push([ana.id, charId]);

    expect(await c.setMemberCharacter(ana.id, id, charId)).toBe(true);
    const state = await loadTable(dm.id, id);
    expect(state?.party).toHaveLength(1);
    expect(state?.party[0]).toMatchObject({ name: "Table Hero", ownerName: "Ana", level: 1 });
    expect(state!.party[0].maxHp).toBeGreaterThan(0);
    expect(state!.party[0].armorClass).toBeGreaterThan(10);

    // Someone else's character id brings nothing.
    expect(await getTableCharacters([{ userId: bo.id, characterId: charId }])).toEqual([]);
    expect(await loadTable(bo.id, id)).toBeNull();
  });

  it("keeps maps per campaign, hides DM-only tokens, and lets players move only their own", async () => {
    const id = await c.createCampaign(dm, "Map Table");
    campaignsMade.push(id);
    const other = await c.createCampaign(dm, "Other Table");
    campaignsMade.push(other);
    const code = (await c.getCampaign(dm.id, id))!.inviteCode!;
    await c.joinCampaign(ana, code);

    const mapId = (await m.createMap(id, "Cave", { cols: 10, rows: 8, cell: 70, offsetX: 0, offsetY: 0, showGrid: true }))!;
    expect(mapId).toBeTruthy();
    const [hero, goblin] = (await m.addTokens(id, mapId, [
      { name: "Ana's hero", x: 0, y: 0, size: "Medium", color: "#2980b9", ownerId: ana.id },
      { name: "Goblin", x: 5, y: 5, size: "Small", color: "#c0392b", hidden: true },
    ]))!;

    // Not shown yet: players see no map.
    expect((await loadTable(ana.id, id))?.map).toBeNull();
    expect(await c.setActiveMap(dm.id, id, mapId)).toBe(true);
    expect(await c.setActiveMap(ana.id, id, mapId)).toBe(false);
    const anaMap = (await loadTable(ana.id, id))!.map!;
    expect(anaMap.tokens.map((t) => t.name)).toEqual(["Ana's hero"]);
    expect((await loadTable(dm.id, id))!.map!.tokens).toHaveLength(2);
    expect((await loadTable(dm.id, id))!.maps!.map((x) => x.name)).toEqual(["Cave"]);
    expect((await loadTable(ana.id, id))!.maps).toBeUndefined();

    // Ana moves her token (kept on the map), not the goblin.
    const v = await m.moveToken(id, mapId, hero.id, 20, 3, ana.id);
    expect(v).toBeGreaterThan(anaMap.version);
    expect((await m.getMap(id, mapId, ana.id, dm.id))!.tokens[0]).toMatchObject({ x: 9, y: 3 });
    expect(await m.moveToken(id, mapId, goblin.id, 1, 1, ana.id)).toBeNull();
    expect(await m.moveToken(id, mapId, goblin.id, 1, 1)).not.toBeNull();

    // A map id used with another campaign changes nothing.
    expect(await m.moveToken(other, mapId, hero.id, 0, 0)).toBeNull();
    expect(await m.getMap(other, mapId, dm.id, dm.id)).toBeNull();

    // A smaller grid pulls tokens back onto it; revealing shows the goblin.
    expect(await m.updateMap(id, mapId, "Cave", { cols: 5, rows: 4, cell: 70, offsetX: 0, offsetY: 0, showGrid: true })).toBe(true);
    expect((await m.getMap(id, mapId, dm.id, dm.id))!.tokens.map((t) => [t.x, t.y])).toEqual([[4, 3], [1, 1]]);
    expect(await m.updateToken(id, mapId, goblin.id, { hidden: false })).toBe(true);
    expect((await m.getMap(id, mapId, ana.id, dm.id))!.tokens).toHaveLength(2);

    // Images are stored apart from the tokens sent on every refresh.
    const png = "data:image/png;base64,iVBORw0KGgo=";
    expect(await m.setMapImage(id, mapId, png, 700, 560, { cols: 10, rows: 8, cell: 70, offsetX: 0, offsetY: 0, showGrid: true })).toBe(true);
    expect((await m.getMapImage(id, mapId))?.dataUrl).toBe(png);
    expect((await m.getMap(id, mapId, ana.id, dm.id))!.image).toEqual({ width: 700, height: 560, version: 1 });

    expect(await m.removeToken(id, mapId, goblin.id)).toBe(true);
    expect(await m.deleteMap(id, mapId)).toBe(true);
    expect(await m.listMaps(id)).toEqual([]);
  });
});
