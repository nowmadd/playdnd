"use client";

import Link from "next/link";
import { useMemo } from "react";
import { effectiveInput, lessonPicks, levelFeats, levelOf, subclassOf, type CurrentSpells, type EffectiveInput, type LevelUp } from "@/lib/character/advancement";
import { movementOf } from "@/lib/character/hazards";
import { bagOf, spendSupply } from "@/lib/character/inventory";
import { applyPlay, playEffects, withMaxHp, type PlayState } from "@/lib/character/play";
import { alwaysPrepared, castingFor, castingKey } from "@/lib/character/prepare";
import { castingParts, classesAt, deriveStats, magicInitiateSources, speciesSpells, sumParts, type ClassAt } from "@/lib/character/rules";
import type { CharacterInput } from "@/lib/character/schema";
import { formatModifier } from "@/lib/character/scores";
import {
  ABILITY_NAMES,
  CLASS_CHOICE_INFO,
  CLASS_FEATURES,
  canLevelUp,
  getSubclass,
  getBackground,
  getClass,
  getFeat,
  getSpecies,
  getSpell,
  type Ability,
} from "@/lib/rules";
import { PlayProvider, usePlay } from "./play/PlayContext";
import { Conditions, HeroicInspiration, HitPoints, MaxHpChange, Rests, Slots } from "./play/PlayControls";
import { Portrait } from "./play/Portrait";
import { ConcentrateButton, Concentration, StandUp, modeOf } from "./play/Turn";
import { ActionsTab } from "./sheet/ActionsTab";
import { Companions, hasCompanions } from "./sheet/Companions";
import { ExploreTab } from "./sheet/ExploreTab";
import { Gear } from "./sheet/Gear";
import { NumberTip, type Tip } from "./sheet/NumberTip";
import { PrepareSpells } from "./sheet/PrepareSpells";
import { RestChoices } from "./sheet/RestChoices";
import { Experience, SpellbookCopy } from "./sheet/Spellbook";
import { RulesTab } from "./sheet/RulesTab";
import { StatsTab } from "./sheet/StatsTab";
import { WildMagicSurge } from "./sheet/WildMagic";
import { SheetTabs, type SheetTab } from "./SheetTabs";
import { SpellInfo } from "./SpellInfo";

/**
 * The character sheet. With a `characterId` it's playable: HP, conditions, rests and spent
 * resources are tracked and saved. Without one (the creation wizard's preview) it's read-only.
 */
export function CharacterSheet({
  character,
  level = 1,
  characterId,
  play,
  playRev,
  portrait,
  advancement,
  current,
}: {
  character: CharacterInput;
  level?: number;
  characterId?: string;
  play?: PlayState;
  /** Revision of the saved play state (see PlayProvider). */
  playRev?: number;
  portrait?: string;
  /** Choices made at each level gained; the level follows from them. */
  advancement?: LevelUp[];
  /** Spell lists changed during play. */
  current?: CurrentSpells;
}) {
  const effective = useMemo(() => effectiveInput(character, advancement, current), [character, advancement, current]);
  return (
    <PlayProvider characterId={characterId} initial={play} initialRev={playRev}>
      <Sheet character={effective} level={advancement ? levelOf(advancement) : level} characterId={characterId} portrait={portrait} />
    </PlayProvider>
  );
}

function Sheet({ character, level, characterId, portrait }: { character: EffectiveInput; level: number; characterId?: string; portrait?: string }) {
  const classes = classesAt(character, level);
  const sp = getSpecies(character.speciesId);
  const bg = getBackground(character.backgroundId);
  const option = sp?.option?.choices.find((c) => c.id === character.speciesOption);
  const { play, editable, update } = usePlay();
  const built = deriveStats(character, level, bagOf(character, play), play.scores);
  const base = withMaxHp(built, play);
  const spendNow = (id: string) =>
    update((p) => {
      const bag = bagOf(character, p);
      // Making an attack roll ends hiding.
      return { ...p, hidden: undefined, items: spendSupply(bag.items, id) };
    });
  const fx = playEffects(play, base.maxHp, base.speed);
  const s = applyPlay(base, fx);
  // Advantage from a feature (Feral Instinct) and Disadvantage from a condition cancel out.
  const initAdv = s.initiativeAdvantage || fx.initiative === "advantage";
  const initDis = s.armorPenalty.untrained || fx.initiative === "disadvantage";
  const initiativeMode = modeOf(initAdv, initDis);
  const heroicOnLongRest = s.resources.some((r) => r.name.startsWith("Heroic Inspiration"));
  const wizard = classes.find((c) => c.view.classId === "wizard");
  const diviner = wizard && wizard.level >= 3 && subclassOf(wizard.view) === "diviner";
  const portentDice = diviner ? (wizard.level >= 14 ? 3 : 2) : 0;
  const classLine = classes
    .map((c) => {
      const sub = getSubclass(subclassOf(c.view));
      const name = getClass(c.view.classId)?.name ?? c.view.classId;
      return `${name}${classes.length > 1 ? ` ${c.level}` : ""}${sub ? ` (${sub.name})` : ""}`;
    })
    .join(" / ");
  const lessons = lessonPicks(character);
  const originCount = s.feats.length - levelFeats(character).length - lessons.length;

  const tabs: SheetTab[] = [
    {
      id: "stats",
      label: "Stats",
      content: <StatsTab s={s} fx={fx} weaponMasteries={character.weaponMasteries} />,
    },
    { id: "actions", label: "Actions", content: <Card><ActionsTab s={s} fx={fx} onUse={editable ? spendNow : undefined} initiativeMode={{ adv: initAdv, dis: initDis }} /></Card> },
    { id: "spells", label: "Spells", content: <Card><SpellsTab character={character} classes={classes} level={level} s={s} characterId={characterId} /></Card> },
    ...(hasCompanions(character, level, s)
      ? [{ id: "companions", label: "Companions", content: <Card><Companions character={character} level={level} s={s} characterId={characterId} /></Card> }]
      : []),
    {
      id: "gear",
      label: "Gear",
      content: (
        <Card>
          <Gear character={character} level={level} s={s} />
        </Card>
      ),
    },
    { id: "explore", label: "Explore", content: <ExploreTab s={s} fx={fx} /> },
    {
      id: "features",
      label: "Features",
      content: (
        <Card>
          <div className="flex flex-col gap-6 text-sm">
            {classes.map((c) => <ClassFeatures key={c.view.classId} at={c} first={c === classes[0]} />)}
            {sp && (
              <FeatureGroup title={`${sp.name} traits`}>
                {sp.traits.map((t) => <Feature key={t.name} name={t.name} source={sp.name} text={t.description} />)}
                {option && sp.option && <Feature name={`${sp.option.label}: ${option.name}`} source={sp.name} text={option.description} />}
              </FeatureGroup>
            )}
            {s.feats.length > 0 && (
              <FeatureGroup title="Feats">
                {s.feats.slice(0, originCount).map((id, i) => {
                  const feat = getFeat(id);
                  if (!feat) return null;
                  const fromBackground = i === 0 && bg?.originFeat === id;
                  const miList = fromBackground ? bg.magicInitiateList : character.bonusFeatList;
                  const list = id === "magic-initiate" && miList ? ` (${miList})` : "";
                  return <Feature key={`${id}-${i}`} name={feat.name + list} source={fromBackground ? bg.name : "Versatile"} text={feat.description} />;
                })}
                {levelFeats(character).map(({ level: at, pick }) => {
                  const feat = getFeat(pick.id);
                  if (!feat) return null;
                  const asi = Object.entries(pick.asi ?? {}).map(([a, n]) => `${a.toUpperCase()} +${n}`).join(", ");
                  const extra = [asi, pick.magicInitiate?.list, ...(pick.skills ?? []), ...(pick.tools ?? [])].filter(Boolean).join(", ");
                  return <Feature key={`level-${at}`} name={feat.name + (extra ? ` (${extra})` : "")} source={`Level ${at}`} text={feat.description} />;
                })}
                {lessons.map((pick) => {
                  const feat = getFeat(pick.id);
                  if (!feat) return null;
                  const extra = [pick.magicInitiate?.list, ...(pick.skills ?? []), ...(pick.tools ?? [])].filter(Boolean).join(", ");
                  return <Feature key={`lessons-${pick.id}`} name={feat.name + (extra ? ` (${extra})` : "")} source="Lessons of the First Ones" text={feat.description} />;
                })}
              </FeatureGroup>
            )}
            <div>
              <h4 className="mb-2 font-display text-sm font-semibold uppercase tracking-wider text-accent">Background</h4>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Def term="Background" value={bg?.name ?? "—"} />
                <Def term="Size" value={character.size} />
                <Def term="Alignment" value={character.alignment || "—"} />
              </dl>
              <div className="mt-3">
                <div className="text-xs uppercase tracking-wider text-muted">Backstory</div>
                <p className="whitespace-pre-wrap">{character.backstory || <span className="text-muted">No backstory yet.</span>}</p>
              </div>
            </div>
          </div>
        </Card>
      ),
    },
    { id: "rules", label: "Rules", content: <Card><RulesTab /></Card> },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Hero banner: always visible, whatever page is open */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-surface-2 via-surface to-background p-4 sm:p-5">
        <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />
        <div className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-4">
          <Portrait
            characterId={characterId}
            name={character.name || "Unnamed hero"}
            initial={portrait}
            level={level}
            className="h-20 w-20 sm:row-span-2 sm:h-32 sm:w-32"
          />
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-2">
            <div className="min-w-0">
              <h2 className="truncate font-display text-2xl font-bold sm:text-3xl">{character.name || "Unnamed hero"}</h2>
              <p className="text-sm text-muted">
                {option ? `${option.name} ` : ""}
                {sp?.name} {classLine} · Level {level}
              </p>
              <Experience level={level} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {characterId && classes.some((c) => canLevelUp(c.view.classId)) && level < 20 && (
                <Link
                  href={`/characters/${characterId}/level-up`}
                  className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-background shadow-[0_0_16px] shadow-accent/40 hover:bg-accent-strong"
                >
                  Level up
                </Link>
              )}
              <Rests
                maxHp={s.maxHp}
                hitDice={s.hitDice}
                conMod={s.modifiers.con}
                resources={s.resources}
                heroicOnLongRest={heroicOnLongRest}
                memorize={!!wizard && wizard.level >= 5}
                portentDice={portentDice}
                effects={s.rest}
                awake={sp?.id === "elf"}
              />
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1 sm:col-start-2">
            <HitPoints maxHp={s.maxHp} defenses={s.defenses} resistAll={fx.resistAll} reduction={s.damageReduction} resources={s.resources} rerollOnes={s.rerollOnes} />
            <NumberTip tip={{ title: "Hit Point maximum", text: "How much damage you can take. Each level adds your class's Hit Die (rolled or its fixed value) and your Constitution modifier.", parts: s.breakdown.maxHp, total: s.maxHp }} className="mt-1 px-1 text-xs text-muted">
              Max HP {s.maxHp}
            </NumberTip>
            <MaxHpChange baseMax={built.maxHp} />
          </div>
        </div>

        <div className="relative mt-4 grid grid-cols-5 gap-2">
          <StatChip label="AC" tip={{ title: "Armor Class", text: "An attack hits you if its total equals or beats this number.", parts: s.breakdown.armorClass, total: s.armorClass }}>{s.armorClass}</StatChip>
          <StatChip label="Init" tip={{ title: "Initiative", text: `Roll d20 and add this when combat starts. Higher goes first.${initiativeMode ? ` You have ${initiativeMode === "advantage" ? "Advantage" : "Disadvantage"} on the roll.` : ""}`, parts: s.breakdown.initiative, total: formatModifier(s.initiative) }}>
            {formatModifier(s.initiative)}
            {initiativeMode && <Badge kind={initiativeMode} />}
          </StatChip>
          <StatChip label="Speed" tip={{ title: "Speed", text: `How many feet you can move on your turn: ${Math.floor(s.speed / 5)} squares on a 5-ft grid.`, parts: s.breakdown.speed, total: s.speed }} danger={s.speed < base.speed}>{s.speed}</StatChip>
          <StatChip label="Prof" tip={{ title: "Proficiency Bonus", text: `Added to rolls you're trained in: proficient skills, saves, weapons and spells. It depends only on your character level (${level}): it starts at +2 and grows at levels 5, 9, 13 and 17.` }}>{formatModifier(s.proficiencyBonus)}</StatChip>
          <div className="flex items-center justify-center rounded-xl bg-black/25 py-2 ring-1 ring-white/5">
            <HeroicInspiration />
          </div>
        </div>

        <div className="relative mt-2 flex items-center gap-3 rounded-xl bg-black/25 px-3 py-2 text-sm ring-1 ring-white/5">
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.2em] text-muted">Conditions</span>
          <div className="min-w-0 flex-1">
            <Conditions fx={fx} />
          </div>
          <StandUp speed={s.speed} cost={movementOf(s).standUp} />
        </div>

        <Concentration s={s} unbreakable={classes.some((c) => c.view.classId === "ranger" && c.level >= 13) ? ["hunters-mark"] : []} />

        <RestChoices character={character} level={level} characterId={characterId} />
      </section>

      <SheetTabs tabs={tabs} />
    </div>
  );
}

type Derived = ReturnType<typeof deriveStats>;

function SpellsTab({ character, classes, level, s, characterId }: { character: EffectiveInput; classes: ClassAt[]; level: number; s: Derived; characterId?: string }) {
  const hasCasting = s.spellcasting.length > 0 || s.otherCasting.length > 0;
  return (
    <div className="flex flex-col gap-4">
      {s.armorPenalty.untrained && (
        <p className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm">You can&apos;t cast spells while you wear armor you&apos;re not trained with.</p>
      )}
      {hasCasting && (
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          {s.spellcasting.map((c) => (
            <CastingNumbers key={c.classId} term={`${c.name} (${ABILITY_NAMES[c.ability]})`} c={c} s={s} />
          ))}
          {s.otherCasting.map((c) => (
            <CastingNumbers key={c.label} term={`${c.label} (${ABILITY_NAMES[c.ability]})`} c={c} s={s} />
          ))}
          {s.spellSlots.map((slot) => (
            <div key={`${slot.pact ? "pact" : "slot"}-${slot.level}`} className="py-1.5 first:pt-0 last:pb-0">
              <dt className="text-xs uppercase tracking-wider text-muted">
                {slot.pact ? "Pact Magic slots" : "Spell slots"} · level {slot.level}
              </dt>
              <dd className="mt-1 flex items-center gap-2">
                <Slots slot={slot} />
                <span className="text-xs text-muted">{slot.pact ? "Short or Long Rest" : "Long Rest"}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {classes.length > 1 && s.spellcasting.length > 1 && (
        <p className="text-xs text-muted">
          Multiclass spellcasting: slots come from all your spellcasting classes together, but each class prepares spells as if it were your only class, with its own ability.
        </p>
      )}
      {classes.map((c) => (
        <div key={c.view.classId} className="flex flex-col gap-3">
          {classes.length > 1 && castingFor(castingKey(c.view)) && <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-accent">{getClass(c.view.classId)?.name} spells</h4>}
          <PrepareSpells character={c.view} level={c.level} characterId={characterId} multiclass={classes.length > 1} />
          <ClassSpells character={c.view} level={c.level} />
          {c.view.classId === "sorcerer" && <WildMagicSurge sorcerer={c.view} level={c.level} s={s} />}
          {c.view.classId === "wizard" && <SpellbookCopy character={character} level={level} characterId={characterId} startingGold={s.gold} />}
        </div>
      ))}
      <SpellsPanel character={character} level={level} featureSpells={s.featureSpells} />
      {!hasCasting && <p className="text-sm text-muted">This character doesn&apos;t cast spells.</p>}
    </div>
  );
}

/** Spell save DC and spell attack for one source of spells, each explaining itself. */
function CastingNumbers({ term, c, s }: { term: string; c: { ability: Ability; saveDc: number; attack: number }; s: Derived }) {
  const attack = castingParts(c.ability, s.modifiers, s.proficiencyBonus);
  const penalty = c.attack - sumParts(attack);
  if (penalty) attack.push({ label: "Exhaustion", value: penalty });
  return (
    <div className="py-1.5 first:pt-0 last:pb-0">
      <dt className="text-xs uppercase tracking-wider text-muted">{term}</dt>
      <dd className="flex flex-wrap gap-x-3">
        <NumberTip tip={{ title: "Spellcasting modifier", text: `Your ${ABILITY_NAMES[c.ability]} modifier. Spells use it for their save DC and attack bonus, and some add it to damage or healing.`, total: formatModifier(s.modifiers[c.ability]) }}>Modifier {formatModifier(s.modifiers[c.ability])}</NumberTip>
        <NumberTip tip={{ title: "Spell save DC", text: "When your spell calls for a saving throw, the target needs this number or higher to succeed.", parts: castingParts(c.ability, s.modifiers, s.proficiencyBonus, true), total: c.saveDc }}>Save DC {c.saveDc}</NumberTip>
        <NumberTip tip={{ title: "Spell attack bonus", text: "When your spell makes an attack, roll d20 and add this. You hit if the total equals or beats the target's Armor Class.", parts: attack, total: formatModifier(c.attack) }}>Attack {formatModifier(c.attack)}</NumberTip>
      </dd>
    </div>
  );
}

/** One class's cantrips, prepared, always-prepared and spellbook spells. */
function ClassSpells({ character, level }: { character: EffectiveInput; level: number }) {
  if (!castingFor(castingKey(character))) return null;
  const picks = character.spells ?? { cantrips: [], prepared: [] };
  const groups: SpellGroup[] = [
    { title: "Cantrips", ids: picks.cantrips },
    { title: "Prepared", ids: picks.prepared },
    { title: "Always prepared", ids: alwaysPrepared(character, level) },
    { title: "Spellbook", ids: picks.spellbook ?? [] },
  ];
  return <SpellGroups groups={groups} />;
}

type SpellGroup = { title: string; ids: string[]; notes?: Record<string, string> };

/** A class's features up to its level: level 1 features and picks, later features, and the subclass's. */
function ClassFeatures({ at, first }: { at: ClassAt; first: boolean }) {
  const { view, level } = at;
  const cls = getClass(view.classId);
  if (!cls) return null;
  const subclass = getSubclass(subclassOf(view));
  const later = (CLASS_FEATURES[cls.id] ?? []).filter((f) => f.level <= level && f.name !== "Ability Score Improvement" && f.name !== "Epic Boon");
  return (
    <>
      <FeatureGroup title={`${cls.name} features${first ? "" : ` (level ${level})`}`}>
        {cls.features.map((f) => <Feature key={f.name} name={f.name} source={cls.name} text={f.description} />)}
        {later.map((f) => <Feature key={`${f.level}-${f.name}`} name={f.name} source={`${cls.name} ${f.level}`} text={f.description} />)}
        {cls.level1Choices?.map((kind) => {
          const info = CLASS_CHOICE_INFO[kind];
          const picked = info.options.find((o) => o.id === view.classChoices?.[kind]);
          return picked ? <Feature key={kind} name={`${info.label}: ${picked.name}`} source={cls.name} text={picked.description} /> : null;
        })}
      </FeatureGroup>
      {subclass && (
        <FeatureGroup title={`${subclass.name} features`}>
          {subclass.features.filter((f) => f.level <= level).map((f) => <Feature key={f.name} name={f.name} source={`${subclass.name} ${f.level}`} text={f.description} />)}
        </FeatureGroup>
      )}
    </>
  );
}

/** Spells that don't belong to a class: species, features, Magic Initiate, Invocations, the Book of Shadows. */
function SpellsPanel({ character, level, featureSpells = [] }: { character: EffectiveInput; level: number; featureSpells?: Derived["featureSpells"] }) {
  const groups: SpellGroup[] = [];
  const fromSpecies = speciesSpells(character);
  if (fromSpecies) {
    const notes: Record<string, string> = {};
    for (const s of fromSpecies.spells) {
      if (s.fromLevel > level) notes[s.id] = `from level ${s.fromLevel}`;
      else if (s.note) notes[s.id] = s.note;
    }
    groups.push({ title: fromSpecies.label, ids: fromSpecies.spells.map((s) => s.id), notes });
  }
  for (const g of featureSpells) groups.push({ title: g.title, ids: g.spells, notes: Object.fromEntries(g.spells.map((id) => [id, g.note])) });
  for (const src of magicInitiateSources(character)) {
    const pick = character.magicInitiate?.[src.key];
    if (pick) groups.push({ title: `Magic Initiate (${src.list})${src.key === "lessons" ? " · Lessons of the First Ones" : ""}`, ids: [...pick.cantrips, ...(pick.spell ? [pick.spell] : [])] });
  }
  if (character.tomeSpells) {
    groups.push({ title: "Book of Shadows", ids: [...character.tomeSpells.cantrips, ...character.tomeSpells.rituals] });
  }
  return <SpellGroups groups={groups} />;
}

function SpellGroups({ groups }: { groups: SpellGroup[] }) {
  const shown = groups.filter((g) => g.ids.length);
  if (!shown.length) return null;
  return (
    <div className="flex flex-col gap-3 text-sm">
      {shown.map((g) => (
        <div key={g.title}>
          <div className="text-xs uppercase tracking-wider text-muted">{g.title}</div>
          <ul className="mt-1 grid gap-1.5 sm:grid-cols-2">
            {g.ids.map((id) => {
              const sp = getSpell(id);
              if (!sp) return null;
              return (
                <li key={id} className="flex flex-col gap-1">
                  <SpellInfo id={id} className="w-full flex-1 rounded-lg border border-border px-3 py-2 text-left transition-colors hover:border-accent/60 hover:bg-surface-2">
                  <span className="font-medium">{sp.name}</span>
                  {sp.concentration && <span className="ml-1 text-xs text-muted">(C)</span>}
                  {sp.ritual && <span className="ml-1 text-xs text-muted">(R)</span>}
                  {g.notes?.[id] && <span className="ml-1 text-xs text-muted">· {g.notes[id]}</span>}
                  <span className="block text-xs text-muted">
                    {sp.level ? `Level ${sp.level}` : "Cantrip"} · {sp.castingTime} · {sp.range} · {sp.components} · {sp.duration}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">{sp.summary}</span>
                  </SpellInfo>
                  {sp.concentration && <ConcentrateButton id={id} />}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function StatChip({ label, children, tip, danger }: { label: string; children: React.ReactNode; tip: Tip; danger?: boolean }) {
  return (
    <NumberTip tip={tip} className="flex flex-col items-center justify-center bg-black/25 py-2 ring-1 ring-white/5">
      <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted">{label}</span>
      <span className={`font-display text-xl font-bold leading-tight sm:text-2xl ${danger ? "text-danger" : ""}`}>{children}</span>
    </NumberTip>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <section className="min-w-0 rounded-xl border border-border bg-surface p-4">{children}</section>;
}




function Badge({ kind }: { kind: "advantage" | "disadvantage" | "fail" }) {
  const text = kind === "advantage" ? "ADV" : kind === "disadvantage" ? "DIS" : "FAIL";
  const color = kind === "advantage" ? "bg-success/20 text-success" : "bg-danger/20 text-danger";
  return <span className={`ml-1 rounded px-1 text-[9px] font-bold tracking-wider ${color}`} title={kind === "fail" ? "Automatic failure" : kind}>{text}</span>;
}

function FeatureGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="mb-2 font-display text-sm font-semibold uppercase tracking-wider text-accent">{title}</h4>
      <ul className="flex flex-col gap-3">{children}</ul>
    </div>
  );
}

function Def({ term, value }: { term: string; value: string }) {
  return (
    <div className="py-1.5 first:pt-0 last:pb-0">
      <dt className="text-xs uppercase tracking-wider text-muted">{term}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Feature({ name, source, text }: { name: string; source: string; text: string }) {
  return (
    <li>
      <div className="font-semibold">
        {name} <span className="text-xs font-normal text-muted">· {source}</span>
      </div>
      <p className="text-muted">{text}</p>
    </li>
  );
}
