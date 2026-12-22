"use client";

import { useState, useTransition } from "react";
import { saveCharacter } from "@/app/characters/actions";
import { CharacterSheet } from "@/components/CharacterSheet";
import {
  STEPS,
  cantripCount,
  featSkillCount,
  grantedSkills,
  languageCount,
  magicInitiateSources,
  toolSlots,
  validateCharacter,
  weaponMasteryOptions,
  type Step,
} from "@/lib/character/rules";
import type { CharacterInput } from "@/lib/character/schema";
import { RARE_LANGUAGES, getBackground, getClass, getFeat, getSpecies } from "@/lib/rules";
import { AbilitiesStep, BackgroundStep, ClassStep, DetailsStep, EquipmentStep, SkillsStep, SpeciesStep, SpellsStep, UNASSIGNED } from "./steps";
import { inputClass } from "./ui";
import { extraMoney, startXp, suggestedItems } from "@/lib/character/startLevel";

const STEP_LABELS: Record<Step | "review", string> = {
  class: "Class",
  background: "Background",
  species: "Species",
  abilities: "Abilities",
  skills: "Skills",
  spells: "Spells",
  equipment: "Equipment",
  details: "Details",
  review: "Review",
};
const ALL_STEPS = [...STEPS, "review"] as const;
type WizardStep = (typeof ALL_STEPS)[number];

const EMPTY: CharacterInput = {
  name: "",
  classId: "",
  backgroundId: "",
  speciesId: "",
  size: "Medium",
  scoreMethod: "standard",
  baseScores: UNASSIGNED,
  backgroundBonus: { mode: "1-1-1" },
  classSkills: [],
  speciesSkills: [],
  featSkills: [],
  classChoices: {},
  expertise: [],
  spells: { cantrips: [], prepared: [] },
  magicInitiate: {},
  weaponMasteries: [],
  toolChoices: {},
  featTools: [],
  languages: [],
};

/** Apply a change, then clear any choices it made invalid. */
function applyChange(prev: CharacterInput, patch: Partial<CharacterInput>): CharacterInput {
  const next = { ...prev, ...patch };

  if (patch.classId !== undefined && patch.classId !== prev.classId) {
    next.classSkills = [];
    next.classChoices = {};
    next.expertise = [];
    next.spells = { cantrips: [], prepared: [] };
    next.weaponMasteries = [];
    next.tomeSpells = undefined;
    next.equipment = undefined; // class kits differ between classes
  }

  if (patch.speciesId !== undefined && patch.speciesId !== prev.speciesId) next.speciesSpellAbility = undefined;

  // Pact of the Tome spells only apply while that invocation is chosen.
  if (next.classChoices?.invocation !== "pact-of-the-tome") next.tomeSpells = undefined;

  // Weapon Mastery picks must stay within what the class (and its order) is proficient with.
  const masteryIds = new Set(weaponMasteryOptions(next).map((w) => w.id));
  next.weaponMasteries = (next.weaponMasteries ?? []).filter((id) => masteryIds.has(id));

  // Keep only tool picks whose source (background, class, feat) still exists.
  const slots = toolSlots(next);
  const prevSlots = new Map(toolSlots(prev).map((s) => [s.key, s.label]));
  next.toolChoices = Object.fromEntries(
    slots
      .filter((s) => prevSlots.get(s.key) === s.label) // same source and kind
      .map((s) => [s.key, (next.toolChoices?.[s.key] ?? []).filter((t) => s.options.includes(t))]),
  );

  // Languages: trim to the allowed number and drop rare ones if no longer allowed.
  const rareAllowed = getClass(next.classId)?.bonusLanguages ?? 0;
  const rare = RARE_LANGUAGES as readonly string[];
  let langs = next.languages;
  if (!rareAllowed) langs = langs.filter((l) => !rare.includes(l));
  next.languages = langs.slice(0, languageCount(next));

  // Too many cantrips after switching away from Thaumaturge or Magician: drop the extras.
  const cantrips = next.spells?.cantrips ?? [];
  const maxCantrips = cantripCount(next);
  if (cantrips.length > maxCantrips) next.spells = { ...next.spells!, cantrips: cantrips.slice(0, maxCantrips) };

  // Magic Initiate picks only make sense for the list they were made from.
  const miLists = Object.fromEntries(magicInitiateSources(next).map((s) => [s.key, s.list]));
  const prevLists = Object.fromEntries(magicInitiateSources(prev).map((s) => [s.key, s.list]));
  for (const key of ["background", "bonus"] as const) {
    if (miLists[key] !== prevLists[key] && next.magicInitiate?.[key]) {
      const rest = { ...next.magicInitiate };
      delete rest[key];
      next.magicInitiate = rest;
    }
  }

  if (patch.backgroundId !== undefined && patch.backgroundId !== prev.backgroundId) {
    const bg = getBackground(next.backgroundId);
    if (bg) next.backgroundBonus = { mode: "2-1", plus2: bg.abilities[0], plus1: bg.abilities[1] };
    // Drop picks that the new background now grants for free.
    const granted = new Set(grantedSkills(next.backgroundId));
    next.classSkills = next.classSkills.filter((s) => !granted.has(s));
    next.speciesSkills = next.speciesSkills.filter((s) => !granted.has(s));
    next.featSkills = next.featSkills.filter((s) => !granted.has(s));
    const feat = getFeat(next.bonusFeat ?? "");
    if (feat && bg?.originFeat === feat.id && !feat.repeatable) {
      next.bonusFeat = undefined;
    }
    if (bg?.magicInitiateList && bg.magicInitiateList === next.bonusFeatList) next.bonusFeatList = undefined;
  }

  if (patch.speciesId !== undefined && patch.speciesId !== prev.speciesId) {
    const sp = getSpecies(next.speciesId);
    next.speciesOption = undefined;
    next.size = sp?.sizes[0] ?? "Medium";
    next.speciesSkills = [];
    next.bonusFeat = undefined;
  }

  if (patch.bonusFeat !== undefined && patch.bonusFeat !== prev.bonusFeat) {
    next.bonusFeatList = undefined;
  }

  // The number of Skilled picks depends on background + bonus feat; start over if it changed.
  if (featSkillCount(next) !== featSkillCount(prev)) {
    next.featSkills = [];
    next.featTools = [];
  }

  // Expertise only applies to skills the character is still proficient in.
  const proficient = new Set([...grantedSkills(next.backgroundId), ...next.classSkills, ...next.speciesSkills, ...next.featSkills]);
  next.expertise = (next.expertise ?? []).filter((s) => proficient.has(s));

  return next;
}

/** Fill in fields that characters saved by older versions of the app don't have. */
function fromSaved(saved: CharacterInput): CharacterInput {
  return {
    ...EMPTY,
    ...saved,
    classChoices: saved.classChoices ?? {},
    expertise: saved.expertise ?? [],
    spells: saved.spells ?? { cantrips: [], prepared: [] },
    magicInitiate: saved.magicInitiate ?? {},
    weaponMasteries: saved.weaponMasteries ?? [],
    toolChoices: saved.toolChoices ?? {},
    featTools: saved.featTools ?? [],
  };
}

/** Create a character, or edit one when `initial` and `characterId` are given. */
export function CharacterWizard({ initial, characterId, start }: { initial?: CharacterInput; characterId?: string; start?: WizardStart } = {}) {
  const [startLevel, setStartLevel] = useState(start?.level ?? 1);
  const [extraGold, setExtraGold] = useState(start?.extraGold ?? false);
  const [draft, setDraft] = useState<CharacterInput>(() => (initial ? fromSaved(initial) : EMPTY));
  // Editing opens on the first step that needs attention, or on Review if nothing does.
  const [step, setStep] = useState<WizardStep>(() => {
    if (!initial) return "class";
    const errors = validateCharacter(fromSaved(initial));
    return ALL_STEPS.find((s) => s !== "review" && errors.some((e) => e.step === s)) ?? "review";
  });
  // Rolled scores can be reassigned among themselves, so start from the saved values.
  const [rolls, setRolls] = useState<number[]>(() =>
    initial?.scoreMethod === "roll" ? Object.values(initial.baseScores).filter((v) => v > 0) : [],
  );
  const [saveErrors, setSaveErrors] = useState<string[]>([]);
  const [saving, startSaving] = useTransition();

  const update = (patch: Partial<CharacterInput>) => setDraft((prev) => applyChange(prev, patch));

  const errors = validateCharacter(draft);
  const errorsFor = (s: WizardStep) => (s === "review" ? errors : errors.filter((e) => e.step === s));
  const index = ALL_STEPS.indexOf(step);
  // A step is reachable once every step before it is complete.
  const reachable = (s: WizardStep) => ALL_STEPS.slice(0, ALL_STEPS.indexOf(s)).every((p) => errorsFor(p).length === 0);
  const stepErrors = errorsFor(step);

  const go = (s: WizardStep) => {
    setStep(s);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = () =>
    startSaving(async () => {
      setSaveErrors([]);
      const result = await saveCharacter(draft, characterId, characterId ? undefined : { level: startLevel, extraGold: startLevel >= 5 && extraGold, ...(start?.campaignId ? { campaignId: start.campaignId } : {}) });
      // On success the server redirects to the new sheet, so we only get here on failure.
      if (result && !result.ok) setSaveErrors(result.errors);
    });

  const stepProps = { draft, update };

  return (
    <div className="flex flex-col gap-6">
      {!characterId && <StartLevel start={start} level={startLevel} setLevel={setStartLevel} extraGold={extraGold} setExtraGold={setExtraGold} />}
      <ol className="flex flex-wrap gap-2">
        {ALL_STEPS.map((s, i) => {
          const done = s !== "review" && errorsFor(s).length === 0;
          const canGo = reachable(s);
          return (
            <li key={s}>
              <button
                type="button"
                disabled={!canGo}
                onClick={() => go(s)}
                aria-current={s === step ? "step" : undefined}
                className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                  s === step
                    ? "border-accent bg-accent text-background"
                    : canGo
                      ? "border-border hover:border-accent"
                      : "cursor-not-allowed border-border text-muted opacity-50"
                }`}
              >
                <span className="font-mono text-xs">{done ? "✓" : i + 1}</span> {STEP_LABELS[s]}
              </button>
            </li>
          );
        })}
      </ol>

      <div>
        {step === "class" && <ClassStep {...stepProps} />}
        {step === "background" && <BackgroundStep {...stepProps} />}
        {step === "species" && <SpeciesStep {...stepProps} />}
        {step === "abilities" && <AbilitiesStep {...stepProps} rolls={rolls} setRolls={setRolls} />}
        {step === "skills" && <SkillsStep {...stepProps} />}
        {step === "spells" && <SpellsStep {...stepProps} />}
        {step === "equipment" && <EquipmentStep {...stepProps} />}
        {step === "details" && <DetailsStep {...stepProps} />}
        {step === "review" && <CharacterSheet character={draft} />}
      </div>

      {(step === "review" ? [...stepErrors.map((e) => e.message), ...saveErrors] : []).length > 0 && (
        <ul className="rounded-lg border border-danger/50 bg-danger/10 p-4 text-sm text-danger">
          {[...stepErrors.map((e) => e.message), ...saveErrors].map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}

      <div className="sticky bottom-0 -mx-4 flex items-center gap-3 border-t border-border bg-background/95 px-4 py-4 backdrop-blur">
        {index > 0 && (
          <button type="button" onClick={() => go(ALL_STEPS[index - 1])} className="rounded-md border border-border px-4 py-2 text-sm hover:border-accent">
            Back
          </button>
        )}
        {step !== "review" && stepErrors.length > 0 && <p className="text-sm text-muted">{stepErrors[0].message}</p>}
        <div className="ml-auto">
          {step === "review" ? (
            <button
              type="button"
              onClick={save}
              disabled={saving || errors.length > 0}
              className="rounded-md bg-accent px-5 py-2 font-semibold text-background hover:bg-accent-strong disabled:opacity-50"
            >
              {saving ? "Saving…" : characterId ? "Save changes" : startLevel > 1 ? `Save and go to level ${startLevel}` : "Save character"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => go(ALL_STEPS[index + 1])}
              disabled={stepErrors.length > 0}
              className="rounded-md bg-accent px-5 py-2 font-semibold text-background hover:bg-accent-strong disabled:opacity-50"
            >
              Next
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Where a new character starts: level 1, a level the player picks, or the level the campaign set. */
export interface WizardStart {
  level: number;
  extraGold: boolean;
  campaignId?: string;
  campaignName?: string;
}

function StartLevel({ start, level, setLevel, extraGold, setExtraGold }: { start?: WizardStart; level: number; setLevel: (n: number) => void; extraGold: boolean; setExtraGold: (on: boolean) => void }) {
  const money = extraMoney(level);
  const items = suggestedItems(level);
  if (start?.campaignId) {
    return (
      <div className="rounded-xl border border-accent/50 bg-accent/10 p-3 text-sm">
        Making a character for <strong>{start.campaignName}</strong>, starting at <strong>level {start.level}</strong>
        {start.level >= 5 && start.extraGold && money ? `, with extra starting money (${money.label})` : ""}.
        {start.level > 1 && <span className="text-muted"> Build level 1 here; after saving you gain each level in turn, then go back to the campaign.</span>}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3 text-sm">
      <label className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Starting level</span>
        <select value={level} onChange={(e) => setLevel(Number(e.target.value))} className={`${inputClass} w-auto py-1`}>
          {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>Level {n}{n === 1 ? " (new adventurer)" : ""}</option>
          ))}
        </select>
      </label>
      {level > 1 && (
        <p className="text-xs text-muted">
          Build the character at level 1 first. After saving you gain each level in turn (Hit Points, subclass, feats, spells), and start with {startXp(level).toLocaleString("en-US")} XP.
          {items ? ` Your DM might also give you magic items (the guide suggests ${items}).` : ""}
        </p>
      )}
      {money && (
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={extraGold} onChange={(e) => setExtraGold(e.target.checked)} />
          Extra starting money for level {level}: {money.label} (if your DM allows it)
        </label>
      )}
    </div>
  );
}
