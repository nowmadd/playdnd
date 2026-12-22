import { describe, expect, it } from "vitest";
import { makeTimer, onTurnChange, type ConditionTimer } from "./timers";

// Turn order: A, B, C, round after round.
function run(timers: ConditionTimer[], turns: [string | undefined, string][]) {
  const log: string[] = [];
  let now = timers;
  for (const [ended, started] of turns) {
    const r = onTurnChange(now, ended, started);
    for (const t of r.expired) log.push(`${t.condition} ends as ${started} starts`);
    for (const t of r.saves) log.push(`${t.tokenId} saves`);
    now = r.keep;
  }
  return { log, now };
}

describe("condition timers", () => {
  it("lasts until the end of the creature's next turn, also when set on its own turn", () => {
    // Set on A's turn, on B: ends when B's turn ends.
    const onB = makeTimer("1", "B", "Stunned", "endOfNext", "A")!;
    expect(run([onB], [["A", "B"]]).log).toEqual([]);
    expect(run([onB], [["A", "B"], ["B", "C"]]).log).toEqual(["Stunned ends as C starts"]);
    // Set on B's own turn: not the end of this turn, the next one.
    const self = makeTimer("2", "B", "Dodging", "endOfNext", "B")!;
    expect(run([self], [["B", "C"], ["C", "A"], ["A", "B"]]).now).toHaveLength(1);
    expect(run([self], [["B", "C"], ["C", "A"], ["A", "B"], ["B", "C"]]).log).toEqual(["Dodging ends as C starts"]);
  });

  it("lasts until the start of the creature's next turn", () => {
    const t = makeTimer("1", "B", "Prone", "startOfNext", "A")!;
    expect(run([t], [["A", "B"]]).log).toEqual(["Prone ends as B starts"]);
  });

  it("lasts until the end of the source's next turn (the creature acting when it was set)", () => {
    const t = makeTimer("1", "C", "Frightened", "endOfSourceNext", "A")!;
    expect(run([t], [["A", "B"], ["B", "C"], ["C", "A"]]).now).toHaveLength(1);
    expect(run([t], [["A", "B"], ["B", "C"], ["C", "A"], ["A", "B"]]).log).toEqual(["Frightened ends as B starts"]);
  });

  it("counts 1 minute as 10 rounds of the source's turns", () => {
    const t = makeTimer("1", "B", "Charmed", "minute", "A")!;
    const turns: [string, string][] = [];
    for (let i = 0; i < 10; i++) turns.push(["A", "B"], ["B", "C"], ["C", "A"]);
    const r = run([t], turns);
    expect(r.log).toEqual(["Charmed ends as A starts"]);
    expect(r.now).toHaveLength(0);
  });

  it("repeats the save at the end of each of the creature's turns until it succeeds", () => {
    const t = makeTimer("1", "B", "Paralyzed", "removed", "A", { ability: "wis", dc: 13 })!;
    expect(t.count).toBeNull();
    const r = run([t], [["A", "B"], ["B", "C"], ["C", "A"], ["A", "B"], ["B", "C"]]);
    expect(r.log).toEqual(["B saves", "B saves"]);
    expect(r.now).toHaveLength(1);
    expect(makeTimer("2", "B", "Prone", "removed", "A")).toBeUndefined();
  });
});
