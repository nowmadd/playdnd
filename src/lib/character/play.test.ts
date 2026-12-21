import { describe, expect, it } from "vitest";
import type { Resource } from "./rules";
import {
  activeConditions,
  canRest,
  currentHp,
  deathSave,
  emptyPlay,
  heal,
  hitDieHealing,
  longRest,
  playEffects,
  playStateSchema,
  setExhaustion,
  setTempHp,
  shortRest,
  spend,
  spendSlot,
  takeDamage,
  toggleCondition,
  type PlayState,
} from "./play";

const MAX = 12;

describe("damage and healing", () => {
  it("starts at full HP", () => {
    expect(currentHp(emptyPlay(), MAX)).toBe(12);
  });

  it("loses Temporary HP first (5 temp, 7 damage → lose 2 HP)", () => {
    const p = takeDamage(setTempHp(emptyPlay(), 5), 7, MAX);
    expect(p.tempHp).toBe(0);
    expect(currentHp(p, MAX)).toBe(10);
  });

  it("Temporary HP replace, they don't stack", () => {
    expect(setTempHp(setTempHp(emptyPlay(), 10), 12).tempHp).toBe(12);
  });

  it("drops to 0 and falls Unconscious", () => {
    const p = takeDamage(emptyPlay(), 15, MAX);
    expect(currentHp(p, MAX)).toBe(0);
    expect(p.dead).toBe(false);
    expect(activeConditions(p, MAX)).toEqual(expect.arrayContaining(["unconscious", "incapacitated", "prone"]));
  });

  it("massive damage kills (max 12, at 6 HP, 18 damage)", () => {
    const p = takeDamage({ ...emptyPlay(), hp: 6 }, 18, MAX);
    expect(p.dead).toBe(true);
  });

  it("damage at 0 HP is a Death Save failure, two on a Critical Hit", () => {
    const down = takeDamage(emptyPlay(), 12, MAX);
    expect(takeDamage(down, 1, MAX).deathSaves.failures).toBe(1);
    expect(takeDamage(down, 1, MAX, true).deathSaves.failures).toBe(2);
    expect(takeDamage(down, 12, MAX).dead).toBe(true);
  });

  it("healing caps at the maximum and wakes you up", () => {
    expect(currentHp(heal({ ...emptyPlay(), hp: 14 }, 8, 20), 20)).toBe(20);
    const down = deathSave(takeDamage(emptyPlay(), 12, MAX), 5, MAX);
    const up = heal(down, 3, MAX);
    expect(currentHp(up, MAX)).toBe(3);
    expect(up.deathSaves).toEqual({ successes: 0, failures: 0 });
  });
});

describe("death saving throws", () => {
  const down = () => takeDamage(emptyPlay(), 12, MAX);

  it("10 or higher succeeds; three successes make you Stable", () => {
    let p = down();
    for (let i = 0; i < 3; i++) p = deathSave(p, 10, MAX);
    expect(p.stable).toBe(true);
    expect(deathSave(p, 1, MAX)).toBe(p); // Stable creatures don't roll
  });

  it("a 1 counts as two failures; three failures is death", () => {
    let p = deathSave(down(), 1, MAX);
    expect(p.deathSaves.failures).toBe(2);
    p = deathSave(p, 9, MAX);
    expect(p.dead).toBe(true);
  });

  it("a 20 regains 1 HP", () => {
    expect(currentHp(deathSave(down(), 20, MAX), MAX)).toBe(1);
  });
});

describe("rests", () => {
  const resources: Resource[] = [
    { name: "Hit Dice", value: "1d10", source: "Fighter", uses: 1, reset: "long" },
    { name: "Second Wind", value: "", source: "Fighter", uses: 2, reset: "long", shortRegain: 1 },
    { name: "Adrenaline Rush", value: "", source: "Orc", uses: 2, reset: "short" },
  ];

  it("a Hit Point Die heals the roll plus Con, minimum 1", () => {
    expect(hitDieHealing(6, 2)).toBe(8);
    expect(hitDieHealing(1, -3)).toBe(1);
  });

  it("Short Rest: short resources back, Second Wind +1, Pact slots back, Hit Dice spent", () => {
    let p: PlayState = { ...emptyPlay(), hp: 4 };
    p = spend(spend(p, "Second Wind", 2, 2), "Adrenaline Rush", 2, 2);
    p = spendSlot(spendSlot(p, "pact", 1), "1", 2);
    p = shortRest(p, resources, MAX, 1, 7);
    expect(p.used["Second Wind"]).toBe(1);
    expect(p.used["Adrenaline Rush"]).toBe(0);
    expect(p.used["Hit Dice"]).toBe(1);
    expect(p.slotsUsed.pact).toBeUndefined();
    expect(p.slotsUsed["1"]).toBe(1);
    expect(currentHp(p, MAX)).toBe(11);
  });

  it("Long Rest: everything back, Temporary HP gone, Exhaustion −1, Human Heroic Inspiration", () => {
    let p = setExhaustion(setTempHp(spend({ ...emptyPlay(), hp: 3 }, "Hit Dice", 1), 5), 2);
    p = longRest(spendSlot(p, "1", 2), MAX, { heroicInspiration: true });
    expect(currentHp(p, MAX)).toBe(12);
    expect(p.tempHp).toBe(0);
    expect(p.used).toEqual({});
    expect(p.slotsUsed).toEqual({});
    expect(p.exhaustion).toBe(1);
    expect(p.heroicInspiration).toBe(true);
  });

  it("you need at least 1 HP to rest", () => {
    const down = takeDamage(emptyPlay(), 12, MAX);
    expect(canRest(down, MAX)).toBe(false);
    expect(longRest(down, MAX)).toBe(down);
  });
});

describe("conditions and exhaustion", () => {
  it("Exhaustion: −2 per level to D20 Tests, −5 ft Speed per level, death at 6", () => {
    const fx = playEffects(setExhaustion(emptyPlay(), 2), MAX, 30);
    expect(fx.d20).toBe(-4);
    expect(fx.speed).toBe(20);
    expect(setExhaustion(emptyPlay(), 6).dead).toBe(true);
  });

  it("Grappled sets Speed to 0; Poisoned gives Disadvantage on attacks and checks", () => {
    const fx = playEffects(toggleCondition(toggleCondition(emptyPlay(), "grappled"), "poisoned"), MAX, 30);
    expect(fx.speed).toBe(0);
    expect(fx.attackRolls).toBe("disadvantage");
    expect(fx.abilityChecks).toBe("disadvantage");
  });

  it("Paralyzed includes Incapacitated and fails Str and Dex saves", () => {
    const fx = playEffects(toggleCondition(emptyPlay(), "paralyzed"), MAX, 30);
    expect(fx.conditions).toContain("incapacitated");
    expect(fx.autoFailSaves).toEqual(["str", "dex"]);
    expect(fx.noActions).toBe(true);
  });

  it("Advantage and Disadvantage cancel (Invisible and Poisoned)", () => {
    const fx = playEffects(toggleCondition(toggleCondition(emptyPlay(), "invisible"), "poisoned"), MAX, 30);
    expect(fx.attackRolls).toBeUndefined();
  });

  it("the schema accepts a fresh state and rejects unknown conditions", () => {
    expect(playStateSchema.safeParse(emptyPlay()).success).toBe(true);
    expect(playStateSchema.safeParse({ ...emptyPlay(), conditions: ["sleepy"] }).success).toBe(false);
  });
});

describe("portraits", async () => {
  const { portraitSchema } = await import("./schema");
  it("accepts small JPEG, PNG and WebP data URLs", () => {
    expect(portraitSchema.safeParse("data:image/jpeg;base64,/9j/4AAQSkZJRg==").success).toBe(true);
    expect(portraitSchema.safeParse("data:image/webp;base64,UklGRg==").success).toBe(true);
  });
  it("refuses SVG (it can carry script), other URLs and oversized images", () => {
    expect(portraitSchema.safeParse("data:image/svg+xml;base64,PHN2Zz4=").success).toBe(false);
    expect(portraitSchema.safeParse("https://example.com/me.jpg").success).toBe(false);
    expect(portraitSchema.safeParse(`data:image/jpeg;base64,${"A".repeat(300_001)}`).success).toBe(false);
  });
});
