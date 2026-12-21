import { afterAll, describe, expect, it } from "vitest";

// Live test against the database in .env.local. Run with: npm run test:db
// Uses throwaway user ids and deletes everything it creates.
const enabled = process.env.npm_lifecycle_event === "test:db";
if (enabled) process.loadEnvFile(".env.local");
const { getCharacter, insertCharacter, popLevel, pushLevel, removeCharacter, updateCharacter, updatePlay, updatePreparedSpells } = await import("@/lib/characters");
const { emptyPlay } = await import("@/lib/character/play");
const { getMongoClient } = await import("@/lib/db");

const owner = `itest-owner-${Date.now().toString(36)}`;
const stranger = `itest-stranger-${Date.now().toString(36)}`;
const created: string[] = [];

const base = {
  name: "Test Hero",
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
  for (const id of created) await removeCharacter(owner, id);
  await getMongoClient().close();
}, 30_000);

describe.skipIf(!enabled)("character editing (live database)", { timeout: 30_000 }, () => {
  it("updates the owner's character and refuses anyone else", async () => {
    const id = await insertCharacter(owner, base);
    created.push(id);

    expect(await updateCharacter(owner, id, { ...base, name: "Renamed Hero" })).toBe(true);
    const after = await getCharacter(owner, id);
    expect(after?.name).toBe("Renamed Hero");
    expect(after?.level).toBe(1);
    expect(after && after.updatedAt >= after.createdAt).toBe(true);

    expect(await updateCharacter(stranger, id, { ...base, name: "Hijacked" })).toBe(false);
    expect((await getCharacter(owner, id))?.name).toBe("Renamed Hero");
    expect(await getCharacter(stranger, id)).toBeNull();
  });

  it("saves play state, keeps it when the build is edited, and refuses anyone else", async () => {
    const id = await insertCharacter(owner, base);
    created.push(id);
    const play = { ...emptyPlay(), hp: 5, tempHp: 3, conditions: ["poisoned" as const], used: { "Second Wind": 1 } };

    expect(await updatePlay(owner, id, play)).toBe(true);
    expect((await getCharacter(owner, id))?.play).toEqual(play);

    await updateCharacter(owner, id, { ...base, name: "Edited" });
    expect((await getCharacter(owner, id))?.play).toEqual(play);

    expect(await updatePlay(stranger, id, emptyPlay())).toBe(false);
    expect((await getCharacter(owner, id))?.play?.hp).toBe(5);
  });

  it("adds a level once, refuses a stale or foreign request, and undoes it", async () => {
    const id = await insertCharacter(owner, base);
    created.push(id);
    const level2 = { classId: "fighter", hpRoll: 7 };

    expect(await pushLevel(stranger, id, 1, level2, "fighter")).toBe(false);
    expect(await pushLevel(owner, id, 1, level2, "fighter")).toBe(true);
    // A double click replays the same request from level 1: it must not add a second level.
    expect(await pushLevel(owner, id, 1, level2, "fighter")).toBe(false);
    let saved = await getCharacter(owner, id);
    expect(saved?.level).toBe(2);
    expect(saved?.advancement).toEqual([level2]);

    // Editing the build keeps the levels.
    await updateCharacter(owner, id, { ...base, name: "Leveled" });
    expect((await getCharacter(owner, id))?.advancement).toHaveLength(1);

    expect(await popLevel(owner, id, 1)).toBe(false);
    expect(await popLevel(owner, id, 2)).toBe(true);
    saved = await getCharacter(owner, id);
    expect(saved?.level).toBe(1);
    expect(saved?.advancement).toEqual([]);
  });

  it("changes prepared spells only while a rest's window is open", async () => {
    const id = await insertCharacter(owner, base);
    created.push(id);
    expect(await updatePreparedSpells(owner, id, ["bless"], "fighter", "fighter")).toBe(false);
    await updatePlay(owner, id, { ...emptyPlay(), prepare: "longRest" });
    expect(await updatePreparedSpells(owner, id, ["bless"], "fighter", "fighter")).toBe(true);
    const saved = await getCharacter(owner, id);
    expect(saved?.current?.prepared).toEqual(["bless"]);
    expect(saved?.play?.prepare).toBeUndefined();
    // The window closed with the change: a replay does nothing.
    expect(await updatePreparedSpells(owner, id, ["command"], "fighter", "fighter")).toBe(false);
  });
});
