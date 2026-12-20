"use client";

import { useState, useTransition } from "react";
import { saveCharacter } from "@/app/characters/actions";
import { CharacterSheet } from "@/components/CharacterSheet";
import { STEPS, grantedSkills, validateCharacter, type Step } from "@/lib/character/rules";
import type { CharacterInput } from "@/lib/character/schema";
import { getBackground, getFeat, getSpecies } from "@/lib/rules";
import { AbilitiesStep, BackgroundStep, ClassStep, DetailsStep, SkillsStep, SpeciesStep, UNASSIGNED } from "./steps";

const STEP_LABELS: Record<Step | "review", string> = {
  class: "Class",
  background: "Background",
  species: "Species",
  abilities: "Abilities",
  skills: "Skills",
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
  languages: [],
};

/** Apply a change, then clear any choices it made invalid. */
function applyChange(prev: CharacterInput, patch: Partial<CharacterInput>): CharacterInput {
  const next = { ...prev, ...patch };

  if (patch.classId !== undefined && patch.classId !== prev.classId) {
    next.classSkills = [];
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
      next.featSkills = [];
    }
  }

  if (patch.speciesId !== undefined && patch.speciesId !== prev.speciesId) {
    const sp = getSpecies(next.speciesId);
    next.speciesOption = undefined;
    next.size = sp?.sizes[0] ?? "Medium";
    next.speciesSkills = [];
    next.bonusFeat = undefined;
    next.featSkills = [];
  }

  if (patch.bonusFeat !== undefined && patch.bonusFeat !== prev.bonusFeat) {
    next.featSkills = [];
  }

  return next;
}

export function CharacterWizard() {
  const [draft, setDraft] = useState<CharacterInput>(EMPTY);
  const [step, setStep] = useState<WizardStep>("class");
  const [rolls, setRolls] = useState<number[]>([]);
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
      const result = await saveCharacter(draft);
      // On success the server redirects to the new sheet, so we only get here on failure.
      if (result && !result.ok) setSaveErrors(result.errors);
    });

  const stepProps = { draft, update };

  return (
    <div className="flex flex-col gap-6">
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
              {saving ? "Saving…" : "Save character"}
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
