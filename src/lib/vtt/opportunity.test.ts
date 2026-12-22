import { describe, expect, it } from "vitest";
import { provoked, type Watcher } from "./opportunity";

const goblin: Watcher = { token: { id: "g", x: 5, y: 5, size: "Small" }, side: "foes", conditions: [], out: false, reach: 5, reactionUsed: false };
const ogre: Watcher = { token: { id: "o", x: 5, y: 8, size: "Large" }, side: "foes", conditions: [], out: false, reach: 10, reactionUsed: false };
const ana = { token: { id: "a", size: "Medium" as const }, side: "party" as const, disengaged: false };

describe("Opportunity Attacks", () => {
  it("are provoked by leaving reach, not by moving within it or staying away", () => {
    expect(provoked(ana, { x: 6, y: 5 }, { x: 8, y: 5 }, [goblin])).toEqual(["g"]);
    expect(provoked(ana, { x: 6, y: 5 }, { x: 6, y: 6 }, [goblin])).toEqual([]); // still next to it
    expect(provoked(ana, { x: 9, y: 5 }, { x: 10, y: 5 }, [goblin])).toEqual([]);
  });

  it("use the longest reach (a Large ogre with 10 ft)", () => {
    // Ogre covers 5–6 × 8–9; 10 ft reach.
    expect(provoked(ana, { x: 7, y: 8 }, { x: 8, y: 8 }, [ogre])).toEqual([]); // 5 ft to 10 ft
    expect(provoked(ana, { x: 8, y: 8 }, { x: 9, y: 8 }, [ogre])).toEqual(["o"]); // 10 ft to 15 ft
  });

  it("need an enemy with its Reaction that can act; Disengage stops them", () => {
    expect(provoked(ana, { x: 6, y: 5 }, { x: 8, y: 5 }, [{ ...goblin, reactionUsed: true }])).toEqual([]);
    expect(provoked(ana, { x: 6, y: 5 }, { x: 8, y: 5 }, [{ ...goblin, conditions: ["stunned"] }])).toEqual([]);
    expect(provoked(ana, { x: 6, y: 5 }, { x: 8, y: 5 }, [{ ...goblin, side: "party" }])).toEqual([]);
    expect(provoked({ ...ana, disengaged: true }, { x: 6, y: 5 }, { x: 8, y: 5 }, [goblin])).toEqual([]);
  });
});
