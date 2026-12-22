import { describe, expect, it } from "vitest";
import { canMoveToken, clampToMap, feetBetween, freeSpot, gridForImage, initials, tokensFor, type MapToken } from "./map";

const tok = (over: Partial<MapToken>): MapToken => ({ id: "t", name: "T", x: 0, y: 0, size: "Medium", color: "#c0392b", ...over });

describe("battle map rules", () => {
  it("counts 5 ft per square, diagonals included", () => {
    expect(feetBetween({ x: 0, y: 0 }, { x: 3, y: 0 })).toBe(15);
    expect(feetBetween({ x: 0, y: 0 }, { x: 3, y: 3 })).toBe(15);
    expect(feetBetween({ x: 2, y: 5 }, { x: 0, y: 1 })).toBe(20);
  });

  it("keeps a creature's whole space on the map", () => {
    const grid = { cols: 10, rows: 8 };
    expect(clampToMap(9, 7, "Medium", grid)).toEqual({ x: 9, y: 7 });
    expect(clampToMap(9, 7, "Large", grid)).toEqual({ x: 8, y: 6 });
    expect(clampToMap(-3, 2.6, "Huge", grid)).toEqual({ x: 0, y: 3 });
  });

  it("lets players move only their own tokens and hides DM-only ones", () => {
    const mine = tok({ ownerId: "ana" });
    const monster = tok({ hidden: true });
    expect(canMoveToken(mine, "ana", "dm")).toBe(true);
    expect(canMoveToken(mine, "bo", "dm")).toBe(false);
    expect(canMoveToken(monster, "dm", "dm")).toBe(true);
    expect(canMoveToken(monster, "ana", "dm")).toBe(false);
    expect(tokensFor([mine, monster], "ana", "dm")).toEqual([mine]);
    expect(tokensFor([mine, monster], "dm", "dm")).toHaveLength(2);
  });

  it("fits a grid to an image and finds free squares", () => {
    expect(gridForImage(2100, 1400, 30)).toEqual({ cols: 30, rows: 20, cell: 70 });
    const placed = [tok({ x: 0, y: 0, size: "Large" }), tok({ x: 2, y: 0 })];
    expect(freeSpot(placed, "Medium", { cols: 5, rows: 5 })).toEqual({ x: 3, y: 0 });
    expect(freeSpot(placed, "Large", { cols: 5, rows: 5 })).toEqual({ x: 3, y: 0 });
    expect(initials("goblin boss archer")).toBe("GB");
  });
});
