"use client";

import { useState } from "react";
import { d20Test, withLuck } from "@/lib/character/dice";
import { passiveScore, skillMode } from "@/lib/character/hazards";
import {
  READIED_SPELL,
  concentrate,
  concentrationSave,
  endConcentration,
  hide,
  initiativeOptions,
  movementLeft,
  rollInitiative,
  spend,
  standUp,
  startTurn,
  usesLeft,
  type PlayEffects,
  type PlayState,
} from "@/lib/character/play";
import type { DerivedStats } from "@/lib/character/rules";
import { formatModifier } from "@/lib/character/scores";
import { getSpell } from "@/lib/rules";
import { rollDie, usePlay } from "./PlayContext";
import { btn } from "../sheet/panel";

export type Mode = "advantage" | "disadvantage" | undefined;

/** Any Advantage and any Disadvantage cancel out, however many there are. */
export const modeOf = (adv: boolean, dis: boolean): Mode => (adv === dis ? undefined : adv ? "advantage" : "disadvantage");

/** A D20 Test with the character's luck: Halfling Luck rerolls 1s. */
export const rollD20 = (mod: number, mode: Mode, s?: Pick<DerivedStats, "rerollOnes">) => d20Test(mod, mode, rollDie, { rerollOnes: s?.rerollOnes });

/**
 * Lucky: a checkbox to spend a Luck Point for Advantage on the next roll. `take(mode)` gives the roll's
 * mode and spends the point when it's ticked.
 */
export function useLucky(s: Pick<DerivedStats, "resources">) {
  const { play, update } = usePlay();
  const [on, setOn] = useState(false);
  const points = s.resources.find((r) => r.name === "Luck Points");
  const left = points ? usesLeft(play, points) : 0;
  const toggle = left > 0 ? (
    <label className="flex items-center gap-1 text-xs" title="Lucky: spend a Luck Point for Advantage on this roll">
      <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} /> Luck Point ({left})
    </label>
  ) : null;
  const take = (mode: Mode): Mode => {
    const used = on && left > 0 && !!points;
    if (used) {
      update((p) => spend(p, points!.name, points!.uses ?? 0));
      setOn(false);
    }
    return withLuck(mode, used);
  };
  return { toggle, take };
}

/** The spell or effect being concentrated on, with the Constitution save after damage. */
export function Concentration({ s, unbreakable = [] }: { s: DerivedStats; unbreakable?: string[] }) {
  const { play, editable, update } = usePlay();
  const [last, setLast] = useState<string>();
  const lucky = useLucky(s);
  const c = play.concentration;
  const save = s.savingThrows.con.mod;
  const mode: Mode = s.defenses.some((d) => d.includes("Constitution saves to maintain Concentration")) ? "advantage" : undefined;
  // Ranger Relentless Hunter: damage can't break Concentration on Hunter's Mark.
  const safe = !!c?.id && unbreakable.includes(c.id);
  const dc = safe ? undefined : c?.saves?.[0];
  if (!c && !last) return null;
  const answer = (ok: boolean, text: string) => {
    update((p) => concentrationSave(p, ok));
    setLast(`${text} ${ok ? "You keep concentrating." : "Your Concentration ends."}`);
  };
  return (
    <div className={`relative mt-2 rounded-xl px-3 py-2 text-sm ring-1 ${dc ? "bg-danger/10 ring-danger/40" : "bg-violet-500/10 ring-violet-400/30"}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted">Concentration</span>
        <span className="font-semibold">{c ? c.name : "None"}</span>
        {safe && <span className="text-xs text-muted">Damage can&apos;t break it</span>}
        {editable && c && (
          <button type="button" className={`${btn} ml-auto`} title="You can stop at any time, without an action" onClick={() => { update(endConcentration); setLast(undefined); }}>
            End
          </button>
        )}
        {!c && <button type="button" className={`${btn} ml-auto`} onClick={() => setLast(undefined)}>Dismiss</button>}
      </div>
      {dc !== undefined && editable && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span>You took damage: DC {dc} Constitution save.</span>
          <button
            type="button"
            className={btn}
            onClick={() => {
              const r = rollD20(save, lucky.take(mode), s);
              answer(r.total >= dc, `Rolled ${r.text} against DC ${dc}.`);
            }}
          >
            Roll {formatModifier(save)}{mode ? " (Advantage)" : ""}
          </button>
          {lucky.toggle}
          <button type="button" className={btn} onClick={() => answer(true, `Save passed against DC ${dc}.`)}>I passed</button>
          <button type="button" className={btn} onClick={() => answer(false, `Save failed against DC ${dc}.`)}>I failed</button>
          {(c?.saves?.length ?? 0) > 1 && <span className="text-xs text-muted">{c!.saves!.length - 1} more after this</span>}
        </div>
      )}
      {last && <p role="status" className="mt-1 text-xs text-muted">{last}</p>}
    </div>
  );
}

/** Starts or ends Concentration from a spell's card. Casting with a Verbal component also ends hiding. */
export function ConcentrateButton({ id }: { id: string }) {
  const { play, editable, update } = usePlay();
  const spell = getSpell(id);
  if (!editable || !spell?.concentration) return null;
  const on = play.concentration?.id === id;
  const verbal = /\bV\b/.test(spell.components);
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={play.dead}
      className={`${btn} ${on ? "border-violet-400/60 text-violet-300" : ""}`}
      title={on ? "Stop concentrating (no action)" : play.concentration ? `Ends your Concentration on ${play.concentration.name}` : "Start concentrating when you cast it"}
      onClick={() => update((p) => (on ? endConcentration(p) : { ...concentrate(p, spell.name, id), ...(verbal ? { hidden: undefined } : {}) }))}
    >
      {on ? "Stop concentrating" : "Concentrate"}
    </button>
  );
}

const COVERS: [PlayState["cover"], string, string][] = [
  [undefined, "None", "No cover"],
  ["half", "Half", "+2 to AC and Dexterity saves"],
  ["three-quarters", "¾", "Three-Quarters Cover: +5 to AC and Dexterity saves"],
  ["total", "Total", "Total Cover: you can't be targeted directly"],
];

/** Initiative, cover, Dodge, Hide and readied spells: what changes from turn to turn. */
export function TurnTools({ s, fx, initiativeMode }: { s: DerivedStats; fx: PlayEffects; initiativeMode: { adv: boolean; dis: boolean } }) {
  const { play, editable, update } = usePlay();
  const [surprised, setSurprised] = useState(false);
  const [init, setInit] = useState<string>();
  const [stealth, setStealth] = useState<string>();
  const [useOnRoll, setUseOnRoll] = useState<string[]>([]);
  const lucky = useLucky(s);
  if (!editable) return null;
  const optional = initiativeOptions(play, s.resources);
  const regains = s.resources.filter((r) => r.onInitiative && !r.onInitiative.optional);
  const mode = modeOf(initiativeMode.adv, initiativeMode.dis || surprised);
  const stealthMode = skillMode("stealth", s, fx);
  const blocked = fx.noActions || play.dead;
  const box = "rounded-lg border border-border bg-surface-2/40 p-3";
  const head = "mb-2 text-sm font-semibold";
  return (
    <div className="grid gap-2 text-sm sm:grid-cols-2">
      <TurnTracker s={s} fx={fx} />
      <div className={box}>
        <div className={head}>Initiative</div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={btn}
            disabled={play.dead}
            onClick={() => {
              const chosen = optional.filter((r) => useOnRoll.includes(r.name));
              // Uncanny Metabolism heals its die + Monk level.
              const healer = chosen.find((r) => r.onInitiative?.heal);
              const healDie = healer?.onInitiative?.heal;
              const healing = healDie ? rollDie(Number(healDie.dice.replace(/^1?d/, ""))) + healDie.bonus : 0;
              const used = chosen.map((r) => r.name);
              setInit(`${rollD20(s.initiative, lucky.take(mode), s).text}${used.length ? ` · used ${used.join(", ")}` : ""}${healing ? `, healed ${healing} HP` : ""}`);
              update((p) => rollInitiative(p, s.resources, { use: used, healing, maxHp: s.maxHp }));
              setSurprised(false);
              setUseOnRoll([]);
            }}
          >
            Roll {formatModifier(s.initiative)}{mode ? (mode === "advantage" ? " (Advantage)" : " (Disadvantage)") : ""}
          </button>
          <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={surprised} onChange={(e) => setSurprised(e.target.checked)} /> Surprised</label>
          {lucky.toggle}
          {optional.map((r) => (
            <label key={r.name} className="flex items-center gap-1 text-xs" title={r.value}>
              <input type="checkbox" checked={useOnRoll.includes(r.name)} onChange={(e) => setUseOnRoll((u) => (e.target.checked ? [...u, r.name] : u.filter((x) => x !== r.name)))} /> Use {r.name}
            </label>
          ))}
        </div>
        {regains.length > 0 && <p className="mt-1 text-xs text-muted">Rolling also applies {regains.map((r) => r.name).join(", ")}.</p>}
        {init && <p role="status" className="mt-2">Initiative: {init}</p>}
        <p className="mt-2 text-xs text-muted">Score without rolling: {passiveScore(s.initiative, mode)}</p>
      </div>

      <div className={box}>
        <div className={head}>Cover</div>
        <div role="group" aria-label="Cover" className="grid grid-cols-4 overflow-hidden rounded-md border border-border">
          {COVERS.map(([id, name, title]) => (
            <button
              key={name}
              type="button"
              aria-pressed={play.cover === id}
              title={title}
              onClick={() => update((p) => ({ ...p, cover: id }))}
              className={`border-l border-border py-1.5 text-xs first:border-l-0 ${play.cover === id ? "bg-accent font-bold text-background" : "hover:bg-surface-2"}`}
            >
              {name}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">{COVERS.find(([id]) => id === play.cover)?.[2]}{fx.coverBonus > 0 ? `. Your AC is now ${s.armorClass}.` : "."}</p>
      </div>

      <div className={box}>
        <div className={head}>Hide</div>
        <div className="flex flex-wrap items-center gap-2">
          {play.hidden === undefined ? (
            <button
              type="button"
              className={btn}
              disabled={blocked}
              onClick={() => {
                const r = rollD20(s.skills.stealth.mod, lucky.take(stealthMode), s);
                update((p) => hide(p, r.total));
                setStealth(`Rolled ${r.text} against DC 15. ${r.total >= 15 ? "" : "You aren't hidden."}`);
              }}
            >
              Roll Stealth {formatModifier(s.skills.stealth.mod)}{stealthMode ? " (Disadvantage)" : ""}
            </button>
          ) : (
            <>
              <span className="text-success">Hidden: DC {play.hidden} to find you</span>
              <button type="button" className={btn} onClick={() => { update((p) => ({ ...p, hidden: undefined })); setStealth(undefined); }}>No longer hidden</button>
            </>
          )}
        </div>
        {stealth && <p role="status" className="mt-2 text-xs">{stealth}</p>}
        <p className="mt-2 text-xs text-muted">
          {play.hidden === undefined
            ? "You must be Heavily Obscured or behind Three-Quarters or Total Cover, out of every enemy's sight."
            : "You're Invisible until you make a sound louder than a whisper, are found, make an attack roll, or cast a spell with a Verbal component."}
        </p>
      </div>

      <div className={box}>
        <div className={head}>Dodge and Ready</div>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={!!play.dodging} disabled={!play.dodging && (blocked || fx.speed === 0)} className={`${btn} ${play.dodging ? "border-success/60 text-success" : ""}`} onClick={() => update((p) => ({ ...p, dodging: p.dodging ? undefined : true }))}>
            {play.dodging ? "End Dodge (your turn starts)" : "Dodge"}
          </button>
          <button
            type="button"
            disabled={blocked}
            className={btn}
            title="Cast it now, spend its slot, and hold it with Concentration until the start of your next turn"
            onClick={() => update((p) => concentrate(p, READIED_SPELL))}
          >
            Hold a readied spell
          </button>
        </div>
        <p className="mt-2 text-xs text-muted">
          {play.dodging && !fx.dodging
            ? "Dodge does nothing while your Speed is 0."
            : "Dodge: attackers you can see have Disadvantage, and your Dexterity saves have Advantage, until your next turn starts."}
        </p>
      </div>
    </div>
  );
}

const USES = [
  ["action", "Action"],
  ["bonus", "Bonus Action"],
  ["reaction", "Reaction"],
  ["object", "Free object use"],
] as const;

/** What you've used this turn, and how far you can still move. */
function TurnTracker({ s, fx }: { s: DerivedStats; fx: PlayEffects }) {
  const { play, update } = usePlay();
  const turn = play.turn ?? {};
  const left = movementLeft(play, s.speed);
  const change = (patch: Partial<NonNullable<PlayState["turn"]>>) => update((p) => ({ ...p, turn: { ...p.turn, ...patch } }));
  const move = (feet: number) => update((p) => ({ ...p, turn: { ...p.turn, moved: Math.max(0, (p.turn?.moved ?? 0) + feet) } }));
  const prone = fx.conditions.includes("prone");
  const pill = (used: boolean) => `rounded-full border px-2.5 py-1 text-xs font-semibold disabled:opacity-40 ${used ? "border-border text-muted line-through" : "border-success/50 bg-success/10 text-success"}`;
  return (
    <div className="rounded-lg border border-border bg-surface-2/40 p-3 sm:col-span-2">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">Your turn</span>
        <button type="button" className={btn} disabled={play.dead} title="Everything below comes back. Dodge ends, and so does a spell you were holding ready." onClick={() => update(startTurn)}>Start my turn</button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {USES.map(([key, name]) => (
          <button key={key} type="button" aria-pressed={!!turn[key]} disabled={fx.noActions && key !== "object"} title={turn[key] ? "Used. Tap to undo" : "Tap when you use it"} className={pill(!!turn[key])} onClick={() => change({ [key]: !turn[key] })}>
            {name}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span>Movement left: <b>{left} ft</b> <span className="text-xs text-muted">({Math.floor(left / 5)} squares)</span></span>
        <button type="button" className={btn} disabled={left < 5} onClick={() => move(5)}>Move 5 ft</button>
        <button type="button" className={btn} disabled={left < 10} title="Difficult Terrain, climbing, swimming or crawling" onClick={() => move(10)}>5 ft, double cost</button>
        <button type="button" className={btn} disabled={!turn.moved} onClick={() => move(-5)}>Undo 5</button>
        <button type="button" aria-pressed={!!turn.dash} className={`${btn} ${turn.dash ? "border-success/60 text-success" : ""}`} disabled={fx.noActions} onClick={() => change({ dash: !turn.dash })}>Dash</button>
        {!prone && s.speed > 0 && !play.dead && (
          <button type="button" className={btn} title="Costs no action and no movement" onClick={() => update((p) => ({ ...p, conditions: [...p.conditions, "prone"] }))}>Drop Prone</button>
        )}
      </div>
      {play.burning && <p className="mt-2 text-xs text-orange-300">You&apos;re burning: take 1d4 Fire damage at the start of your turn (Explore page).</p>}
    </div>
  );
}

/** Stand up from Prone: half your Speed (`cost`: less with Athlete). */
export function StandUp({ speed, cost = Math.floor(speed / 2) }: { speed: number; cost?: number }) {
  const { play, editable, update } = usePlay();
  if (!editable || play.dead || !play.conditions.includes("prone")) return null;
  // Once movement is being counted this turn, there has to be enough left.
  const short = !!play.turn && movementLeft(play, speed) < cost;
  return (
    <button
      type="button"
      className={`${btn} shrink-0`}
      disabled={speed === 0 || short}
      title={speed === 0 ? "You can't stand up while your Speed is 0" : short ? "Not enough movement left this turn" : undefined}
      onClick={() => update((p) => standUp(p, speed, cost))}
    >
      Stand up ({cost} ft)
    </button>
  );
}
