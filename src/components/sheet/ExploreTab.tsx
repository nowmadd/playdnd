"use client";

import { useState } from "react";
import {
  adjustDamage,
  breathMinutes,
  breathe,
  defenseAgainst,
  endOfDay,
  extinguish,
  fallDice,
  land,
  movementOf,
  specialSpeed,
  suffocate,
  type Drunk,
  type Eaten,
} from "@/lib/character/hazards";
import { PACE, takeDamage, type PlayEffects } from "@/lib/character/play";
import type { DerivedStats } from "@/lib/character/rules";
import { formatModifier } from "@/lib/character/scores";
import { rollDie, usePlay } from "../play/PlayContext";
import { modeOf, rollD20 } from "../play/Turn";
import { Panel, btn } from "./panel";

/** Movement (jumps, climbing, special speeds) and the environment's hazards, worked out for this character. */
export function ExploreTab({ s, fx }: { s: DerivedStats; fx: PlayEffects }) {
  const m = movementOf(s);
  const minutes = breathMinutes(s.modifiers.con);
  const stats: [string, string, string][] = [
    ["Speed", `${s.speed} ft`, "Dash moves you this far again."],
    ["Long Jump", `${m.longJump.running} ft`, `${m.longJump.standing} ft standing. Uses your ${m.longJump.ability} score; the longer one needs a 10 ft run-up.`],
    ["High Jump", `${m.highJump.running} ft`, `${m.highJump.standing} ft standing. You reach 1½ times your height above that.`],
    ["Climb, swim, crawl", `${m.slow} ft`, `${m.slowDifficult} ft in Difficult Terrain. A Climb or Swim Speed avoids the extra cost.`],
    ["Difficult Terrain", `${m.difficult} ft`, "Each foot costs 1 extra foot."],
    ["Stand up", s.speed ? `${m.standUp} ft` : "Can't", "Movement spent to end Prone."],
    ["Hold breath", minutes < 1 ? "30 sec" : `${minutes} min`, "Then you start to suffocate."],
  ];
  return (
    <div className="flex flex-col gap-4">
      <Panel title="Movement">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {stats.map(([name, value, note]) => (
            <div key={name} className="rounded-lg bg-black/25 p-2.5 ring-1 ring-white/5">
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted">{name}</dt>
              <dd>
                <span className="font-display text-xl font-bold">{value}</span>
                <span className="block text-xs text-muted">{note}</span>
              </dd>
            </div>
          ))}
        </dl>
        {s.movement.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {s.movement.map((x) => <li key={x} className="rounded-md bg-surface-2 px-2 py-1 text-xs">{specialSpeed(x, s)}</li>)}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted">A jump also uses your movement. Landing in Difficult Terrain needs a DC 10 Acrobatics check ({formatModifier(s.skills.acrobatics.mod)}) or you fall Prone.</p>
      </Panel>
      <div className="grid gap-4 md:grid-cols-2">
        <Travel />
        <Mounted s={s} fx={fx} />
        <Underwater />
        <Falling s={s} fx={fx} />
        <Fire s={s} fx={fx} />
        <Breath />
        <Supplies s={s} />
      </div>
    </div>
  );
}

const PACE_NOTES = {
  fast: "Disadvantage on Perception, Survival and Stealth",
  normal: "Disadvantage on Stealth",
  slow: "Advantage on Perception and Survival",
};

function Travel() {
  const { play, editable, update } = usePlay();
  return (
    <Panel title="Travel pace">
      <ul className="flex flex-col gap-1.5 text-sm">
        {(["fast", "normal", "slow"] as const).map((id) => {
          const p = PACE[id];
          const on = play.pace === id;
          return (
            <li key={id}>
              <button
                type="button"
                disabled={!editable}
                aria-pressed={on}
                onClick={() => update((x) => ({ ...x, pace: on ? undefined : id }))}
                className={`w-full rounded-lg border px-3 py-2 text-left ${on ? "border-accent bg-accent/10" : "border-border enabled:hover:border-muted"}`}
              >
                <span className="font-semibold capitalize">{id}</span> <span className="text-xs text-muted">{p.minute} ft a minute · {p.hour} miles an hour · {p.day} miles a day</span>
                <span className="block text-xs text-muted">{PACE_NOTES[id]}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted">{play.pace ? "Your skills and passive scores show it. Tap again when you stop; rolling Initiative ends it too." : "Tap the group's pace to apply it to your skills."} Mounts can go twice as far for 1 hour, then need a rest.</p>
    </Panel>
  );
}

function Mounted({ s, fx }: { s: DerivedStats; fx: PlayEffects }) {
  const { play, editable, update } = usePlay();
  const [last, setLast] = useState<string>();
  const mod = s.savingThrows.dex.mod;
  const mode = modeOf(fx.advantageSaves.includes("dex"), s.armorPenalty.untrained || fx.disadvantageSaves.includes("dex"));
  const auto = fx.autoFailSaves.includes("dex");
  const save = () => {
    const total = rollD20(mod, mode, s).total;
    const ok = !auto && total >= 10;
    if (!ok) update((p) => (p.conditions.includes("prone") ? p : { ...p, conditions: [...p.conditions, "prone"] }));
    setLast(`${auto ? "You fail automatically" : `Rolled ${total} against DC 10`}: ${ok ? "you stay in the saddle." : "you fall off and are Prone within 5 ft of the mount."}`);
  };
  return (
    <Panel title="Mounted combat">
      <ul className="flex list-disc flex-col gap-1 pl-4 text-xs text-muted">
        <li>Mounting or dismounting costs {Math.floor(s.speed / 2)} ft of movement. The mount must be willing, within 5 ft and at least one size larger than you.</li>
        <li>A trained mount you control acts on your turn, and can only Dash, Disengage or Dodge. Others keep their own Initiative and do as they like.</li>
        <li>Make a DC 10 Dexterity save if the mount is moved against its will, or if you or it are knocked Prone.</li>
      </ul>
      {editable && <button type="button" className={`${btn} mt-2`} disabled={play.dead} onClick={save}>Save to stay on: {formatModifier(mod)}{mode ? ` (${mode === "advantage" ? "Advantage" : "Disadvantage"})` : ""}</button>}
      {last && <p role="status" className="mt-2 text-xs">{last}</p>}
    </Panel>
  );
}

function Underwater() {
  const { play, editable, update } = usePlay();
  return (
    <Panel title="Underwater">
      <p className="text-xs text-muted">Without a Swim Speed, melee weapons have Disadvantage unless they deal Piercing damage. Ranged weapons have Disadvantage and miss beyond normal range. You have Resistance to Fire damage.</p>
      {editable && (
        <label className="mt-2 flex items-center gap-2 text-sm">
          {/* Being submerged also puts out a fire. */}
          <input type="checkbox" checked={!!play.underwater} onChange={(e) => { const on = e.target.checked; update((p) => ({ ...p, underwater: on || undefined, ...(on ? { burning: undefined } : {}) })); }} />
          I&apos;m underwater (marks your attacks and defenses)
        </label>
      )}
    </Panel>
  );
}

function Falling({ s, fx }: { s: DerivedStats; fx: PlayEffects }) {
  const { play, editable, update } = usePlay();
  const [feet, setFeet] = useState("");
  const [half, setHalf] = useState(false);
  const [resist, setResist] = useState(false);
  const [slow, setSlow] = useState(false);
  const [last, setLast] = useState<string>();
  const dice = fallDice(Number(feet) || 0);
  // Monk Slow Fall: a Reaction that takes 5 × level off the damage.
  const slowFall = Number(/falling damage by (\d+)/.exec(s.resources.find((r) => r.name === "Slow Fall")?.value ?? "")?.[1] ?? 0);
  const fall = () => {
    const rolled = Array.from({ length: dice }, () => rollDie(6)).reduce((a, b) => a + b, 0);
    const less = Math.max(0, (half ? Math.floor(rolled / 2) : rolled) - (slow ? slowFall : 0));
    const taken = adjustDamage(less, [...defenseAgainst(s.defenses, "Bludgeoning"), ...(fx.resistAll || resist ? ["resistance" as const] : [])]);
    update((p) => land(p, taken, s.maxHp));
    setLast(taken ? `Rolled ${rolled}. You took ${taken} Bludgeoning damage and are Prone.` : `Rolled ${rolled}. You took no damage and stay on your feet.`);
  };
  return (
    <Panel title="Falling">
      <p className="text-xs text-muted">1d6 Bludgeoning damage per 10 ft, up to 20d6, and you land Prone.</p>
      {editable && (
        <div className="mt-2 flex flex-col gap-2 text-sm">
          <label className="flex items-center gap-2">
            Feet fallen
            <input type="number" min={0} inputMode="numeric" value={feet} onChange={(e) => setFeet(e.target.value)} className="h-8 w-20 rounded-lg border border-border bg-background/60 text-center" />
          </label>
          <label className="flex items-start gap-2 text-xs">
            <input type="checkbox" checked={half} onChange={(e) => { setHalf(e.target.checked); setSlow(false); }} />
            <span>Into water, and passed the DC 15 check (Reaction): Athletics {formatModifier(s.skills.athletics.mod)} or Acrobatics {formatModifier(s.skills.acrobatics.mod)}</span>
          </label>
          {slowFall > 0 && (
            <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={slow} onChange={(e) => { setSlow(e.target.checked); setHalf(false); }} /> Slow Fall (Reaction): −{slowFall}</label>
          )}
          <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={resist} onChange={(e) => setResist(e.target.checked)} /> Resistance to Bludgeoning right now (such as raging)</label>
          <button type="button" className={btn} disabled={!dice || play.dead} onClick={fall}>{dice ? `Roll ${dice}d6 and take it` : "Roll the fall"}</button>
          {last && <p role="status" className="text-xs">{last}</p>}
        </div>
      )}
    </Panel>
  );
}

function Fire({ s, fx }: { s: DerivedStats; fx: PlayEffects }) {
  const { play, editable, update } = usePlay();
  const [last, setLast] = useState<string>();
  const burn = () => {
    const rolled = rollDie(4);
    const taken = adjustDamage(rolled, [...defenseAgainst(s.defenses, "Fire"), ...(fx.resistAll ? ["resistance" as const] : [])]);
    update((p) => takeDamage(p, taken, s.maxHp));
    setLast(`Rolled ${rolled}: ${taken} Fire damage.`);
  };
  return (
    <Panel title="Burning">
      <p className="text-xs text-muted">1d4 Fire damage at the start of each of your turns until the fire is out.</p>
      {editable && (
        <div className="mt-2 flex flex-wrap gap-2">
          {play.burning ? (
            <>
              <button type="button" className={btn} disabled={play.dead} onClick={burn}>Start of turn: 1d4</button>
              <button type="button" className={btn} disabled={fx.noActions} onClick={() => update((p) => extinguish(p, true))} title="An action: you drop Prone and roll on the ground">Drop and roll</button>
              <button type="button" className={btn} onClick={() => update((p) => extinguish(p, false))}>Doused</button>
            </>
          ) : (
            <button type="button" className={btn} disabled={play.dead} onClick={() => { update((p) => ({ ...p, burning: true })); setLast(undefined); }}>Catch fire</button>
          )}
        </div>
      )}
      {last && <p role="status" className="mt-2 text-xs">{last}</p>}
    </Panel>
  );
}

function Breath() {
  const { play, editable, update } = usePlay();
  const gained = play.suffocation ?? 0;
  return (
    <Panel title="Suffocation">
      <p className="text-xs text-muted">Out of breath or choking, you gain 1 Exhaustion level at the end of each of your turns. They all go when you can breathe again.</p>
      {gained > 0 && <p className="mt-2 text-sm text-danger">{gained} Exhaustion {gained === 1 ? "level" : "levels"} from suffocating</p>}
      {editable && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={btn} disabled={play.dead} onClick={() => update(suffocate)}>End of turn without air</button>
          {gained > 0 && !play.dead && <button type="button" className={btn} onClick={() => update(breathe)}>Breathing again</button>}
        </div>
      )}
    </Panel>
  );
}

function Supplies({ s }: { s: DerivedStats }) {
  const { play, editable, update } = usePlay();
  const [food, setFood] = useState<Eaten>("full");
  const [water, setWater] = useState<Drunk>("full");
  const [last, setLast] = useState<string>();
  const con = s.savingThrows.con.mod;
  // Monk Self-Restoration (level 10).
  const immune = s.defenses.some((d) => d.includes("no Exhaustion from hunger or thirst"));
  const finish = () => {
    const roll = rollDie(20) + con;
    const saves = food === "little" && !immune;
    update((p) => endOfDay(p, { food, water, saved: roll >= 10, immune }));
    setLast(saves ? `Constitution save ${roll} against DC 10: ${roll >= 10 ? "no Exhaustion from hunger" : "1 Exhaustion level from hunger"}.` : "Day recorded.");
  };
  const select = "h-8 rounded-lg border border-border bg-surface px-2";
  return (
    <Panel title="Food and water">
      <p className="text-xs text-muted">
        You need 1 pound of food (one day of Rations) and 1 gallon of water a day.
        {immune && " Self-Restoration: hunger and thirst give you no Exhaustion."}
      </p>
      {((play.hunger ?? 0) > 0 || (play.thirst ?? 0) > 0) && (
        <p className="mt-2 text-sm text-danger">
          Exhaustion a rest can&apos;t remove yet: {[play.hunger && `${play.hunger} from hunger`, play.thirst && `${play.thirst} from thirst`].filter(Boolean).join(", ")}
        </p>
      )}
      {(play.foodless ?? 0) > 0 && <p className="mt-1 text-xs">Days without food: {play.foodless}. From the fifth, each one gives 1 Exhaustion level.</p>}
      {editable && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <select aria-label="Food eaten today" value={food} onChange={(e) => setFood(e.target.value as Eaten)} className={select}>
            <option value="full">Ate in full</option>
            <option value="half">Ate half or more</option>
            <option value="little">Ate less than half</option>
            <option value="none">Ate nothing</option>
          </select>
          <select aria-label="Water drunk today" value={water} onChange={(e) => setWater(e.target.value as Drunk)} className={select}>
            <option value="full">Drank in full</option>
            <option value="half">Drank half or more</option>
            <option value="little">Drank less than half</option>
          </select>
          <button type="button" className={btn} disabled={play.dead} onClick={finish}>End the day</button>
        </div>
      )}
      {last && <p role="status" className="mt-2 text-xs">{last}</p>}
    </Panel>
  );
}
