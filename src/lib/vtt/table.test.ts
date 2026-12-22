import { describe, expect, it } from "vitest";
import { canSee } from "./table";

describe("who sees a table message", () => {
  const dm = "dm", ana = "ana", bo = "bo";
  it("shows public lines to everyone", () => {
    for (const v of [dm, ana, bo]) expect(canSee({ userId: ana }, v, dm)).toBe(true);
  });
  it("shows a whisper to the DM only to the DM and its author", () => {
    const e = { userId: ana, to: "dm" };
    expect([dm, ana, bo].map((v) => canSee(e, v, dm))).toEqual([true, true, false]);
  });
  it("keeps a DM's hidden roll to the DM", () => {
    const e = { userId: dm, to: "dm" };
    expect([dm, ana, bo].map((v) => canSee(e, v, dm))).toEqual([true, false, false]);
  });
  it("shows a DM's whisper to that player only", () => {
    const e = { userId: dm, to: bo };
    expect([dm, ana, bo].map((v) => canSee(e, v, dm))).toEqual([true, false, true]);
  });
});
