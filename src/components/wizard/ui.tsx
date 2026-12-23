"use client";

import { SKILL_INFO, type Skill } from "@/lib/rules";

export function StepHeader({ title, text }: { title: string; text: string }) {
  return (
    <div className="mb-5">
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      <p className="mt-1 text-sm text-muted">{text}</p>
    </div>
  );
}

export function ChoiceCard({
  selected,
  onSelect,
  title,
  subtitle,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors ${
        selected ? "border-accent bg-surface-2" : "border-border bg-surface hover:border-muted"
      }`}
    >
      <span className="font-display text-lg font-semibold">{title}</span>
      {subtitle && <span className="text-xs text-muted">{subtitle}</span>}
      {children && <span className="mt-2 text-sm text-muted">{children}</span>}
    </button>
  );
}

export function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="mt-6 rounded-xl border border-border bg-surface p-4">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-accent">{title}</h3>
        {aside && <span className="text-xs text-muted">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

/**
 * Pick exactly `count` skills from `options`. Skills in `taken` (granted or picked
 * elsewhere) are shown but disabled, so the same proficiency is never chosen twice.
 */
export function SkillPicker({
  options,
  value,
  count,
  taken,
  onChange,
}: {
  options: readonly Skill[];
  value: Skill[];
  count: number;
  taken: Set<Skill>;
  onChange: (skills: Skill[]) => void;
}) {
  const full = value.length >= count;
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((skill) => {
        const selected = value.includes(skill);
        const blocked = !selected && (taken.has(skill) || full);
        return (
          <button
            key={skill}
            type="button"
            disabled={blocked}
            aria-pressed={selected}
            onClick={() => onChange(selected ? value.filter((s) => s !== skill) : [...value, skill])}
            title={taken.has(skill) && !selected ? "You already have this skill" : undefined}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${
              selected
                ? "border-accent bg-accent text-background"
                : blocked
                  ? "cursor-not-allowed border-border text-muted opacity-40"
                  : "border-border hover:border-accent"
            }`}
          >
            {SKILL_INFO[skill].name}
          </button>
        );
      })}
    </div>
  );
}

/** An input's look without a width, for fields that set their own (w-16, w-auto…). */
export const inputBase = "rounded-md border border-border bg-surface-2 px-3 py-2 text-foreground placeholder:text-muted focus:border-accent focus:outline-none";
/** A full-width input. Don't add another width to it: which one wins depends on CSS order; use inputBase. */
export const inputClass = `w-full ${inputBase}`;

/** Pick exactly `count` values from a list of strings (tools, languages). Single picks swap on click. */
export function ChipPicker({
  options,
  value,
  count,
  onChange,
  disabled = new Set<string>(),
}: {
  options: readonly string[];
  value: string[];
  count: number;
  onChange: (values: string[]) => void;
  disabled?: Set<string>;
}) {
  const full = value.length >= count;
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const selected = value.includes(opt);
        const blocked = !selected && (disabled.has(opt) || (full && count !== 1));
        return (
          <button
            key={opt}
            type="button"
            disabled={blocked}
            aria-pressed={selected}
            onClick={() => onChange(selected ? value.filter((v) => v !== opt) : count === 1 ? [opt] : [...value, opt])}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${
              selected
                ? "border-accent bg-accent text-background"
                : blocked
                  ? "cursor-not-allowed border-border text-muted opacity-40"
                  : "border-border hover:border-accent"
            }`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

const CASTING_ABILITIES = [
  { id: "int", name: "Intelligence" },
  { id: "wis", name: "Wisdom" },
  { id: "cha", name: "Charisma" },
] as const;

/** Choose Intelligence, Wisdom or Charisma as a spellcasting ability. */
export function CastingAbilityPicker({ value, onChange }: { value?: "int" | "wis" | "cha"; onChange: (a: "int" | "wis" | "cha") => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {CASTING_ABILITIES.map((a) => (
        <button
          key={a.id}
          type="button"
          aria-pressed={value === a.id}
          onClick={() => onChange(a.id)}
          className={`rounded-md border px-3 py-1.5 text-sm ${value === a.id ? "border-accent bg-accent text-background" : "border-border hover:border-accent"}`}
        >
          {a.name}
        </button>
      ))}
    </div>
  );
}
