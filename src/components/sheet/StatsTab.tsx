"use client";

import { skillMode, specialSpeed } from "@/lib/character/hazards";
import type { PlayEffects } from "@/lib/character/play";
import type { DerivedStats } from "@/lib/character/rules";
import { sumParts, type Part } from "@/lib/character/rules";
import { formatModifier } from "@/lib/character/scores";
import { ABILITIES, ABILITY_NAMES, SKILLS, SKILL_INFO, getWeapon, type Ability, type Skill } from "@/lib/rules";
import { ScoreChanges } from "../play/ScoreChanges";
import { NumberTip, type Tip } from "./NumberTip";

/**
 * The Stats page. Each ability is one card holding everything rolled with it: the modifier,
 * the score, the saving throw and its skills. Senses, defenses and training follow as tiles and tags.
 */
export function StatsTab({ s, fx, weaponMasteries = [] }: { s: DerivedStats; fx: PlayEffects; weaponMasteries?: string[] }) {
  const defenses = [...(fx.resistAll ? ["Resistance to all damage (Petrified)"] : []), ...s.defenses];
  const masteries = weaponMasteries.map((id) => {
    const w = getWeapon(id);
    return w ? `${w.name} (${w.mastery})` : id;
  });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-muted">Hover or tap a number to see what it means and how it adds up.</p>
      {fx.abilityChecks && (
        <p className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm">
          Your ability checks have Disadvantage from your conditions.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ABILITIES.map((a) => (
          <AbilityCard key={a} ability={a} s={s} fx={fx} />
        ))}
      </div>
      <ScoreChanges />

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        <Card title="Senses">
          <div className="grid grid-cols-3 gap-2">
            <PassiveTile s={s} fx={fx} skill="perception" text="What you notice without actively searching. The DM compares it with a hidden creature's Stealth." />
            <PassiveTile s={s} fx={fx} skill="investigation" text="Clues and details you pick up without actively studying something." />
            <PassiveTile s={s} fx={fx} skill="insight" text="How well you read people without actively trying." />
          </div>
          {s.senses.length + s.movement.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {s.senses.map((x) => <Tag key={x} tone="sky">{x}</Tag>)}
              {s.movement.map((x) => <Tag key={x}>{specialSpeed(x, s)}</Tag>)}
            </div>
          )}
        </Card>

        <Card title="Defenses">
          {defenses.length ? (
            <div className="flex flex-wrap gap-1.5">
              {defenses.map((d) => <Tag key={d} tone="emerald">{d}</Tag>)}
            </div>
          ) : (
            <p className="text-sm text-muted">No resistances or immunities.</p>
          )}
          {s.armorNotes.length > 0 && (
            <ul className="mt-3 flex flex-col gap-1 border-t border-border pt-3 text-xs text-muted">
              {s.armorNotes.map((n) => <li key={n}>{n}</li>)}
            </ul>
          )}
        </Card>

        <Card title="Proficiencies & Training" className="md:col-span-2 lg:col-span-1">
          <div className="flex flex-col gap-3">
            <TagGroup label="Armor" items={s.armorTraining} />
            <TagGroup label="Weapons" items={s.weaponProficiencies} />
            <TagGroup label="Tools" items={s.tools} />
            <TagGroup label="Languages" items={s.languages} />
            {masteries.length > 0 && <TagGroup label="Weapon Mastery" items={masteries} />}
          </div>
        </Card>
      </div>
    </div>
  );
}

function AbilityCard({ ability, s, fx }: { ability: Ability; s: DerivedStats; fx: PlayEffects }) {
  const save = s.savingThrows[ability];
  const skills = SKILLS.filter((k) => SKILL_INFO[k].ability === ability);
  const failSave = fx.autoFailSaves.includes(ability);
  // Armor without training: Disadvantage on every D20 Test with Strength or Dexterity.
  const untrained = s.armorPenalty.untrained && (ability === "str" || ability === "dex");
  // Advantage (Dodge) and Disadvantage cancel out.
  const disadvantage = untrained || fx.disadvantageSaves.includes(ability);
  const advantage = fx.advantageSaves.includes(ability);
  const saveBadge = failSave ? "FAIL" : disadvantage === advantage ? undefined : advantage ? "ADV" : "DIS";

  return (
    <section className="flex flex-col overflow-hidden rounded-xl border border-border bg-surface">
      <header className="flex items-center gap-3 bg-gradient-to-r from-surface-2 to-surface px-3 py-2.5">
        <NumberTip
          tip={{
            title: `${ABILITY_NAMES[ability]} modifier`,
            text: `${ABILITY_USES[ability]} It comes from your score: (${s.scores[ability]} − 10) ÷ 2, rounded down, is ${formatModifier(s.modifiers[ability])}.`,
          }}
          className="flex h-12 w-12 shrink-0 items-center justify-center bg-black/40 font-display text-2xl font-bold ring-1 ring-accent/30"
        >
          {formatModifier(s.modifiers[ability])}
        </NumberTip>
        <div className="min-w-0 flex-1">
          <div className="font-display text-sm font-semibold uppercase tracking-wider text-accent">{ABILITY_NAMES[ability]}</div>
          <div className="text-xs text-muted">Score {s.scores[ability]}</div>
        </div>
      </header>

      <ul className="flex flex-col px-3 py-2 text-sm">
        <Row
          name="Saving Throw"
          mod={save.mod}
          proficient={save.proficient}
          strong
          tip={{
            title: `${ABILITY_NAMES[ability]} saving throw`,
            text: `${failSave ? "You fail this save automatically right now. " : ""}Roll d20 and add this to resist an effect. ${SAVE_USES[ability]}`,
            parts: s.breakdown.savingThrows[ability],
            total: formatModifier(save.mod),
          }}
          badge={saveBadge}
        />
        {skills.map((k) => (
          <Row
            key={k}
            name={SKILL_INFO[k].name}
            mod={s.skills[k].mod}
            proficient={s.skills[k].proficient}
            expertise={s.skills[k].expertise}
            tip={{
              title: SKILL_INFO[k].name,
              text: `${SKILL_USES[k]} Roll d20 and add this. ${s.skills[k].expertise ? "Expertise counts your Proficiency Bonus twice." : s.skills[k].proficient ? "You're proficient, so your Proficiency Bonus is included." : "You aren't proficient, so there's no full Proficiency Bonus."}`,
              parts: s.breakdown.skills[k],
              total: formatModifier(s.skills[k].mod),
            }}
            badge={badgeOf(skillMode(k, s, fx))}
          />
        ))}
      </ul>
    </section>
  );
}

function Row({
  name,
  mod,
  proficient,
  expertise,
  strong,
  badge,
  tip,
}: {
  name: string;
  mod: number;
  proficient: boolean;
  expertise?: boolean;
  strong?: boolean;
  badge?: "FAIL" | "DIS" | "ADV";
  tip: Tip;
}) {
  const status = expertise ? "Expertise" : proficient ? "Proficient" : "Not proficient";
  return (
    <li className={`flex items-center gap-2 py-1.5 ${strong ? "border-b border-border" : ""}`}>
      <span
        aria-label={status}
        title={status}
        className={`h-2.5 w-2.5 shrink-0 rotate-45 rounded-[2px] border ${
          expertise ? "border-accent bg-accent ring-2 ring-accent/40 ring-offset-1 ring-offset-surface" : proficient ? "border-accent bg-accent" : "border-muted/60"
        }`}
      />
      <span className={`min-w-0 flex-1 truncate ${strong ? "font-semibold" : proficient ? "" : "text-muted"}`}>
        {name}
        {expertise && <span className="ml-1.5 text-[9px] font-bold tracking-wider text-accent">EXP</span>}
        {badge && (
          <span className={`ml-1.5 rounded px-1 text-[9px] font-bold tracking-wider ${badge === "ADV" ? "bg-success/20 text-success" : "bg-danger/20 text-danger"}`} title={badge === "FAIL" ? "Automatic failure" : badge === "ADV" ? "Advantage" : "Disadvantage"}>
            {badge}
          </span>
        )}
      </span>
      <NumberTip
        tip={tip}
        className={`w-11 shrink-0 py-0.5 text-center font-mono text-sm font-semibold ${
          proficient ? "bg-accent/15 text-accent ring-1 ring-accent/30" : "bg-black/25 text-foreground"
        }`}
      >
        {formatModifier(mod)}
      </NumberTip>
    </li>
  );
}

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-border bg-surface p-4 ${className}`}>
      <h3 className="mb-3 font-display text-sm font-semibold uppercase tracking-wider text-accent">{title}</h3>
      {children}
    </section>
  );
}

/** 10 + everything you add to the check. Exhaustion lowers rolls, and a passive score isn't rolled, so it's left out. */
function PassiveTile({ s, fx, skill, text }: { s: DerivedStats; fx: PlayEffects; skill: Skill; text: string }) {
  const label = SKILL_INFO[skill].name;
  const parts: Part[] = [{ label: "Base", value: 10 }, ...s.breakdown.skills[skill].filter((p) => p.label !== "Exhaustion")];
  const mode = skillMode(skill, s, fx);
  if (mode) parts.push({ label: mode === "advantage" ? "Advantage" : "Disadvantage", value: mode === "advantage" ? 5 : -5 });
  const value = sumParts(parts);
  return (
    <NumberTip tip={{ title: `Passive ${label}`, text, parts, total: value }} className="flex flex-col items-center bg-black/25 py-2 ring-1 ring-white/5">
      <span className="font-display text-2xl font-bold leading-tight">{value}</span>
      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</span>
    </NumberTip>
  );
}

const badgeOf = (mode: ReturnType<typeof skillMode>) => (mode === "advantage" ? "ADV" : mode === "disadvantage" ? "DIS" : undefined);

const SKILL_USES: Record<Skill, string> = {
  acrobatics: "Keep your balance or pull off a stunt.",
  animalHandling: "Calm, train or steer an animal.",
  arcana: "Know about spells, magic items and the planes.",
  athletics: "Climb, jump farther, swim in rough water or break things.",
  deception: "Lie convincingly or keep up a disguise.",
  history: "Know about past events, people and cultures.",
  insight: "Read someone's mood and intentions.",
  intimidation: "Scare or awe someone into doing what you want.",
  investigation: "Dig up information or work out how something functions.",
  medicine: "Diagnose an illness, find a cause of death or give first aid.",
  nature: "Know about terrain, plants, animals and weather.",
  perception: "Notice what's easy to miss.",
  performance: "Act, tell stories, play music or dance.",
  persuasion: "Win someone over honestly.",
  religion: "Know about gods, rites and holy symbols.",
  sleightOfHand: "Pick pockets, palm things or do tricks.",
  stealth: "Move quietly and stay out of sight.",
  survival: "Track, forage, find your way and avoid natural dangers.",
};

const ABILITY_USES: Record<Ability, string> = {
  str: "Physical power: most melee attacks, Athletics, lifting and carrying.",
  dex: "Agility: ranged and Finesse attacks, Initiative and often Armor Class.",
  con: "Health: added to your Hit Points every level, and to keeping Concentration.",
  int: "Memory and reasoning. Wizards cast with it.",
  wis: "Awareness and willpower. Clerics, Druids and Rangers cast with it.",
  cha: "Force of personality. Bards, Paladins, Sorcerers and Warlocks cast with it.",
};

const SAVE_USES: Record<Ability, string> = {
  str: "Usually against being pushed, pulled or held.",
  dex: "Usually against blasts and traps you can dodge.",
  con: "Usually against poison and cold, and to keep Concentration when you take damage.",
  int: "Usually against attacks on your mind.",
  wis: "Usually against being charmed or frightened.",
  cha: "Usually against being banished or possessed.",
};

const TONES = {
  neutral: "border-border bg-surface-2/60 text-foreground",
  sky: "border-sky-400/30 bg-sky-400/10 text-sky-200",
  emerald: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
};

function Tag({ children, tone = "neutral" }: { children: React.ReactNode; tone?: keyof typeof TONES }) {
  return <span className={`rounded-full border px-2.5 py-0.5 text-xs ${TONES[tone]}`}>{children}</span>;
}

function TagGroup({ label, items }: { label: string; items: string[] }) {
  return (
    <div>
      <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</div>
      {items.length ? (
        <div className="flex flex-wrap gap-1.5">
          {items.map((x) => <Tag key={x}>{x}</Tag>)}
        </div>
      ) : (
        <span className="text-sm text-muted">None</span>
      )}
    </div>
  );
}
