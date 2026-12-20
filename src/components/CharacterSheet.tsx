import { deriveStats } from "@/lib/character/rules";
import type { CharacterInput } from "@/lib/character/schema";
import { formatModifier } from "@/lib/character/scores";
import {
  ABILITIES,
  ABILITY_NAMES,
  MAGIC_INITIATE_LIST,
  SKILLS,
  SKILL_INFO,
  getBackground,
  getClass,
  getFeat,
  getSpecies,
} from "@/lib/rules";

/** Read-only character sheet. Pure rendering, so it works in server and client components. */
export function CharacterSheet({ character, level = 1 }: { character: CharacterInput; level?: number }) {
  const cls = getClass(character.classId);
  const sp = getSpecies(character.speciesId);
  const bg = getBackground(character.backgroundId);
  const option = sp?.option?.choices.find((c) => c.id === character.speciesOption);
  const s = deriveStats(character, level);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display text-3xl font-bold">{character.name || "Unnamed hero"}</h2>
        <p className="text-muted">
          Level {level} {option ? `${option.name} ` : ""}
          {sp?.name} {cls?.name} · {bg?.name} · {character.size}
          {character.alignment ? ` · ${character.alignment}` : ""}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {ABILITIES.map((a) => (
          <div key={a} className="rounded-lg border border-border bg-surface p-3 text-center">
            <div className="text-xs uppercase tracking-wider text-muted">{ABILITY_NAMES[a].slice(0, 3)}</div>
            <div className="font-display text-2xl font-bold">{formatModifier(s.modifiers[a])}</div>
            <div className="text-sm text-muted">{s.scores[a]}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Hit Points" value={s.maxHp} />
        <Stat label="Armor Class" value={s.armorClass} hint={s.armorClassNote} />
        <Stat label="Initiative" value={formatModifier(s.initiative)} />
        <Stat label="Speed" value={`${s.speed} ft`} />
        <Stat label="Proficiency" value={formatModifier(s.proficiencyBonus)} />
        <Stat label="Passive Perception" value={s.passivePerception} />
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Panel title="Saving Throws">
          <ul className="flex flex-col gap-1 text-sm">
            {ABILITIES.map((a) => (
              <ProfRow key={a} label={ABILITY_NAMES[a]} mod={s.savingThrows[a].mod} proficient={s.savingThrows[a].proficient} />
            ))}
          </ul>
        </Panel>

        <Panel title="Skills">
          <ul className="flex flex-col gap-1 text-sm">
            {SKILLS.map((k) => (
              <ProfRow
                key={k}
                label={`${SKILL_INFO[k].name}`}
                sub={SKILL_INFO[k].ability.toUpperCase()}
                mod={s.skills[k].mod}
                proficient={s.skills[k].proficient}
              />
            ))}
          </ul>
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel title="Proficiencies & Languages">
            <dl className="flex flex-col gap-2 text-sm">
              <Def term="Armor" value={cls?.armor.join(", ") || "None"} />
              <Def term="Weapons" value={cls?.weapons.join(", ") || "None"} />
              <Def term="Tools" value={[...(cls?.tools ?? []), bg?.tool].filter(Boolean).join(", ") || "None"} />
              <Def term="Languages" value={["Common", ...character.languages].join(", ")} />
              {s.darkvision > 0 && <Def term="Senses" value={`Darkvision ${s.darkvision} ft`} />}
            </dl>
          </Panel>
          {s.spell && (
            <Panel title="Spellcasting">
              <dl className="flex flex-col gap-2 text-sm">
                <Def term="Ability" value={ABILITY_NAMES[s.spell.ability]} />
                <Def term="Spell save DC" value={String(s.spell.saveDc)} />
                <Def term="Spell attack" value={formatModifier(s.spell.attack)} />
              </dl>
              <p className="mt-3 text-xs text-muted">Spell selection is coming in a later update.</p>
            </Panel>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="Features & Traits">
          <ul className="flex flex-col gap-3 text-sm">
            {cls?.features.map((f) => <Feature key={f.name} name={f.name} source={cls.name} text={f.description} />)}
            {sp?.traits.map((t) => <Feature key={t.name} name={t.name} source={sp.name} text={t.description} />)}
            {option && sp?.option && <Feature name={`${sp.option.label}: ${option.name}`} source={sp.name} text={option.description} />}
          </ul>
        </Panel>
        <div className="flex flex-col gap-6">
          <Panel title="Feats">
            <ul className="flex flex-col gap-3 text-sm">
              {s.feats.map((id, i) => {
                const feat = getFeat(id);
                if (!feat) return null;
                const fromBackground = i === 0 && bg?.originFeat === id;
                const list = fromBackground && id === "magic-initiate" ? ` (${MAGIC_INITIATE_LIST[bg.id]})` : "";
                return (
                  <Feature
                    key={`${id}-${i}`}
                    name={feat.name + list}
                    source={fromBackground ? bg.name : "Versatile"}
                    text={feat.description}
                  />
                );
              })}
            </ul>
          </Panel>
          {bg && (
            <Panel title="Starting Equipment">
              <p className="text-sm text-muted">{bg.equipment}</p>
              <p className="mt-2 text-xs text-muted">Class equipment and the inventory are coming in a later update.</p>
            </Panel>
          )}
          {character.backstory && (
            <Panel title="Backstory">
              <p className="whitespace-pre-wrap text-sm">{character.backstory}</p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-3 text-center" title={hint}>
      <div className="font-display text-2xl font-bold">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      <h3 className="mb-3 font-display text-sm font-semibold uppercase tracking-wider text-accent">{title}</h3>
      {children}
    </section>
  );
}

function ProfRow({ label, sub, mod, proficient }: { label: string; sub?: string; mod: number; proficient: boolean }) {
  return (
    <li className="flex items-center gap-2">
      <span
        aria-label={proficient ? "Proficient" : "Not proficient"}
        className={`h-2.5 w-2.5 shrink-0 rounded-full border ${proficient ? "border-accent bg-accent" : "border-muted"}`}
      />
      <span className="w-8 text-right font-mono">{formatModifier(mod)}</span>
      <span>{label}</span>
      {sub && <span className="text-xs text-muted">{sub}</span>}
    </li>
  );
}

function Def({ term, value }: { term: string; value: string }) {
  return (
    <div>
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
