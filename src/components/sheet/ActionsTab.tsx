"use client";

import type { PlayEffects } from "@/lib/character/play";
import type { Attack, DerivedStats, Resource } from "@/lib/character/rules";
import { formatModifier } from "@/lib/character/scores";
import { ABILITY_NAMES, MASTERY_PROPERTIES, SKILLS, SKILL_INFO, WEAPON_PROPERTIES, type MasteryProperty } from "@/lib/rules";
import { glossaryEntry } from "@/lib/rules/glossary";
import { usePlay } from "../play/PlayContext";
import { NumberTip } from "./NumberTip";
import { Uses } from "../play/PlayControls";
import { TurnTools } from "../play/Turn";

/** Text color per damage type, so a glance tells Fire from Cold. */
const DAMAGE_COLORS: Record<string, string> = {
  Acid: "text-lime-400",
  Bludgeoning: "text-stone-300",
  Cold: "text-sky-300",
  Fire: "text-orange-400",
  Force: "text-fuchsia-300",
  Lightning: "text-yellow-300",
  Necrotic: "text-violet-400",
  Piercing: "text-stone-300",
  Poison: "text-green-400",
  Psychic: "text-pink-300",
  Radiant: "text-amber-200",
  Slashing: "text-stone-300",
  Thunder: "text-indigo-300",
};

/** The actions anyone can take, with this character's numbers. The rules text is the glossary's. */
const COMBAT_ACTIONS = [
  "Attack", "Dash", "Disengage", "Dodge", "Help", "Hide", "Influence", "Magic", "Ready", "Search", "Study", "Utilize",
  "Opportunity Attacks", "Unarmed Strike", "Grappling", "Knocking Out a Creature", "Unseen Attackers and Targets", "Stabilizing a Creature",
].flatMap((term) => glossaryEntry(term) ?? []);

/** The skill bonus for a table row named after a skill ("Insight" → +5). */
function skillBonus(name: string, s: DerivedStats) {
  const skill = SKILLS.find((k) => SKILL_INFO[k].name === name);
  return skill && s.skills[skill].mod;
}

/** The character's own numbers for an action, if it has any. */
function actionNumbers(term: string, s: DerivedStats): string | undefined {
  const dc = 8 + s.modifiers.str + s.proficiencyBonus;
  switch (term) {
    case "Attack": return s.attacksPerAction > 1 ? `You make ${s.attacksPerAction} attacks.` : undefined;
    case "Dash": return `${s.speed} ft more, ${s.speed * 2} ft in all.`;
    case "Hide": return `Stealth ${formatModifier(s.skills.stealth.mod)}.`;
    case "Unarmed Strike": return `Your Strength-based save DC is ${dc}.`;
    case "Grappling": return `To escape: Athletics ${formatModifier(s.skills.athletics.mod)} or Acrobatics ${formatModifier(s.skills.acrobatics.mod)}.`;
    case "Stabilizing a Creature":
    case "Knocking Out a Creature": return `First aid: Medicine ${formatModifier(s.skills.medicine.mod)}.`;
  }
}

/** `onUse` spends ammunition or a thrown flask by its item id; absent on the read-only preview. */
export function ActionsTab({
  s,
  fx,
  onUse,
  initiativeMode = { adv: s.initiativeAdvantage, dis: s.armorPenalty.untrained },
}: {
  s: DerivedStats;
  fx: PlayEffects;
  onUse?: (id: string) => void;
  /** Whether anything gives Advantage or Disadvantage on Initiative. */
  initiativeMode?: { adv: boolean; dis: boolean };
}) {
  const weapons = s.attacks.filter((a) => a.kind === "weapon" || a.kind === "unarmed");
  const thrown = s.attacks.filter((a) => a.kind === "item");
  const cantrips = s.attacks.filter((a) => a.kind === "cantrip");
  const tracked = s.resources.filter((r) => r.uses);
  const passive = s.resources.filter((r) => !r.uses && r.name !== "Portent");
  const portent = s.resources.find((r) => r.name === "Portent");
  const { editable } = usePlay();

  return (
    <div className="flex flex-col gap-6">
      {(fx.attackRolls || fx.noActions) && (
        <p className={`rounded-lg border px-3 py-2 text-sm ${fx.attackRolls === "advantage" && !fx.noActions ? "border-success/40 bg-success/10" : "border-danger/40 bg-danger/10"}`}>
          {fx.noActions
            ? "You can't take actions, Bonus Actions or Reactions right now."
            : `Your attack rolls have ${fx.attackRolls === "advantage" ? "Advantage" : "Disadvantage"} from your conditions.`}
        </p>
      )}

      {editable && (
        <Section title="In combat">
          <TurnTools s={s} fx={fx} initiativeMode={initiativeMode} />
        </Section>
      )}

      <Section title="Weapons">
        {s.attacksPerAction > 1 && (
          <p className="-mt-1 mb-2 text-xs text-accent">Extra Attack: you attack {s.attacksPerAction} times when you take the Attack action.</p>
        )}
        {s.attacks.some((a) => /\d+\/\d+|Ranged spell/.test(`${a.range} ${a.properties.join(" ")}`)) && (
          <p className="-mt-1 mb-2 text-xs text-muted">Ranged attacks have Disadvantage beyond the first range number, and within 5 ft of an enemy who can see you and isn&apos;t Incapacitated.</p>
        )}
        <AttackList attacks={weapons} onUse={onUse} />
      </Section>

      {thrown.length > 0 && (
        <Section title="Items to attack with">
          <AttackList attacks={thrown} onUse={onUse} />
        </Section>
      )}

      {cantrips.length > 0 && (
        <Section title="Cantrips">
          <AttackList attacks={cantrips} />
        </Section>
      )}

      {s.resources.length > 0 && (
        <Section title="Limited Use">
          <div className="grid gap-2 sm:grid-cols-2">
            {portent && <PortentCard r={portent} />}
            {tracked.map((r) => <ResourceCard key={r.name} r={r} />)}
          </div>
          {passive.length > 0 && (
            <ul className="mt-3 flex flex-col gap-1 text-sm">
              {passive.map((r) => (
                <li key={r.name}>
                  <span className="font-semibold">{r.name}:</span> {r.value} <span className="text-xs text-muted">· {r.source}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      <Section title="Actions in Combat">
        <details className="group rounded-lg border border-border">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm">
            <span className="flex flex-wrap gap-1.5">
              {COMBAT_ACTIONS.map((a) => (
                <span key={a.term} className="rounded-full bg-surface-2 px-2 py-0.5 text-xs">{a.term}</span>
              ))}
            </span>
            <span className="shrink-0 text-xs text-muted group-open:rotate-180" aria-hidden>▾</span>
          </summary>
          <dl className="grid gap-x-4 gap-y-2 border-t border-border px-3 py-3 text-sm sm:grid-cols-2">
            {COMBAT_ACTIONS.map((a) => (
              <div key={a.term}>
                <dt className="font-semibold">{a.term}</dt>
                <dd className="text-xs text-muted">
                  {actionNumbers(a.term, s) && <span className="block text-accent">{actionNumbers(a.term, s)}</span>}
                  {a.text}
                  {a.rows && (
                    <ul className="mt-1 flex flex-col gap-0.5">
                      {a.rows.map(([name, use]) => {
                        const bonus = skillBonus(name, s);
                        return <li key={name}><span className="font-semibold text-foreground">{name}{bonus !== undefined ? ` ${formatModifier(bonus)}` : ""}:</span> {use}</li>;
                      })}
                    </ul>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      </Section>
    </div>
  );
}

/** Diviner Portent: the d20s rolled at the last Long Rest. Tap one when you use it. */
function PortentCard({ r }: { r: Resource }) {
  const { play, editable, update } = usePlay();
  const rolls = play.portent ?? [];
  const use = (i: number) => update((p) => ({ ...p, portent: (p.portent ?? []).filter((_, j) => j !== i) }));
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-violet-400/30 bg-violet-400/5 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">Portent</span>
        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">Long Rest</span>
      </div>
      {rolls.length ? (
        <div className="flex flex-wrap gap-2">
          {rolls.map((n, i) => (
            <button
              key={i}
              type="button"
              disabled={!editable}
              onClick={() => use(i)}
              title="Use this roll (replaces a D20 Test)"
              className="flex h-11 w-11 items-center justify-center rounded-lg bg-violet-500/20 font-display text-xl font-bold text-violet-100 ring-1 ring-violet-400/40 hover:bg-violet-500/30"
            >
              {n}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted">No rolls left. You roll new ones when you finish a Long Rest.</p>
      )}
      <p className="text-xs text-muted">{r.value}. Tap a roll when you use it.</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-muted">{title}</h4>
      {children}
    </section>
  );
}

function AttackList({ attacks, onUse }: { attacks: Attack[]; onUse?: (id: string) => void }) {
  return (
    <ul className="flex flex-col gap-2">
      {attacks.map((a) => <AttackCard key={`${a.kind}-${a.name}`} a={a} onUse={onUse} />)}
    </ul>
  );
}

function AttackCard({ a, onUse }: { a: Attack; onUse?: (id: string) => void }) {
  const [dice, ...typeWords] = a.damage.split(" ");
  const type = typeWords.join(" ");
  const tags = a.properties.filter((p) => !p.startsWith("Ammunition") && !p.startsWith("Thrown ("));
  const thrown = a.properties.some((p) => p.startsWith("Thrown"));
  if (thrown) tags.push("Thrown");

  return (
    <li className="flex gap-3 rounded-lg border border-border bg-surface-2/40 p-3">
      <HitBadge a={a} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-semibold leading-tight">{a.name}</div>
            <div className="mt-0.5 text-xs text-muted">
              {[a.range, a.source].filter(Boolean).join(" · ")}
            </div>
          </div>
          <div className="shrink-0 text-right leading-tight">
            <NumberTip tip={{ title: "Damage", text: damageText(dice, a), parts: a.damageParts }} className="font-display text-lg font-bold">{dice}</NumberTip>
            <div className={`text-xs ${DAMAGE_COLORS[type] ?? "text-muted"}`}>{type}</div>
          </div>
        </div>
        {(tags.length > 0 || a.mastery) && (
          <div className="mt-2 flex flex-wrap gap-1">
            {a.mastery && (
              <span
                title={MASTERY_PROPERTIES[a.mastery as MasteryProperty]}
                className="rounded bg-accent/20 px-1.5 py-0.5 text-[11px] font-semibold text-accent"
              >
                Mastery: {a.mastery}
              </span>
            )}
            {tags.map((t) => (
              <span key={t} title={WEAPON_PROPERTIES[t.split(" (")[0]]} className="rounded border border-border px-1.5 py-0.5 text-[11px] text-muted">{t}</span>
            ))}
          </div>
        )}
        {a.supply && (
          <div className="mt-2 flex items-center gap-2 text-xs">
            <span className={a.supply.left ? "" : "text-danger"}>{a.supply.name}: {a.supply.left} left</span>
            {onUse && (
              <button type="button" disabled={!a.supply.left} onClick={() => onUse(a.supply!.id)} className="rounded-md border border-border bg-surface-2 px-2 py-0.5 font-semibold hover:border-muted disabled:opacity-40">
                {a.kind === "item" ? "Throw one" : "Shoot one"}
              </button>
            )}
          </div>
        )}
        {a.notes.length > 0 && (
          <ul className="mt-2 flex flex-col gap-0.5 text-xs text-muted">
            {a.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        )}
      </div>
    </li>
  );
}

function damageText(dice: string, a: Attack): string {
  if (!/^\d/.test(dice)) return `It deals no damage: a target that fails its save is ${dice}.`;
  const roll = /^\d+d\d+/.exec(dice)?.[0];
  if (!roll) return `${a.save ? "A failed save" : "A hit"} deals ${dice} damage. There's no die to roll.`;
  const added = a.damageParts?.some((p) => p.value !== 0) ? ", then add the numbers below" : "";
  return `Roll ${roll}${added}. ${a.save ? "A Critical Hit doesn't apply, because the target saves." : "On a Critical Hit, roll the dice twice."}`;
}

function HitBadge({ a }: { a: Attack }) {
  const box = "flex w-14 shrink-0 flex-col items-center justify-center self-start rounded-md border border-border bg-surface py-1.5";
  if (a.save) {
    return (
      <NumberTip
        tip={{ title: "Save DC", text: `The target rolls d20 plus its ${ABILITY_NAMES[a.save.ability]} save. It needs this number or higher to succeed.`, parts: a.hitParts, total: a.save.dc }}
        className={box}
      >
        <span className="text-[9px] font-semibold uppercase tracking-wider text-muted">DC</span>
        <span className="font-display text-xl font-bold leading-none">{a.save.dc}</span>
        <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-muted">{a.save.ability} save</span>
      </NumberTip>
    );
  }
  return (
    <NumberTip
      tip={{ title: "Attack bonus", text: "Roll d20 and add this. You hit if the total equals or beats the target's Armor Class. A 20 on the die always hits and is a Critical Hit; a 1 always misses.", parts: a.hitParts, total: a.attack !== undefined ? formatModifier(a.attack) : undefined }}
      className={box}
    >
      <span className="font-display text-xl font-bold leading-none">{a.attack !== undefined ? formatModifier(a.attack) : "—"}</span>
      <span className="mt-1 text-[9px] font-semibold uppercase tracking-wider text-muted">to hit</span>
    </NumberTip>
  );
}

function ResourceCard({ r }: { r: Resource }) {
  const reset = r.reset === "short" ? "Short Rest" : "Long Rest";
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface-2/40 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold leading-tight">{r.name}</div>
          <div className="mt-0.5 text-xs text-muted">{r.value} · {r.source}</div>
        </div>
        <span
          title={r.recharge}
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${r.reset === "short" ? "bg-sky-400/15 text-sky-300" : "bg-violet-400/15 text-violet-300"}`}
        >
          {reset}
        </span>
      </div>
      <Uses resource={r} />
      {r.shortRegain && <div className="text-[11px] text-muted">Regain {r.shortRegain} on a Short Rest</div>}
    </div>
  );
}
