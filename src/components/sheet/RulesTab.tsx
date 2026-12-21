"use client";

import { useState } from "react";
import { GLOSSARY_GROUPS, searchGlossary, type GlossaryGroup } from "@/lib/rules/glossary";

/** The rules glossary, searchable during play. */
export function RulesTab() {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<GlossaryGroup>();
  const found = searchGlossary(query, group);
  const chip = (on: boolean) => `rounded-full px-2.5 py-1 text-xs ${on ? "bg-accent font-semibold text-background" : "bg-surface-2 text-muted hover:text-foreground"}`;
  return (
    <div className="flex flex-col gap-4">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search the rules: grapple, falling, cover…"
        aria-label="Search the rules"
        className="w-full rounded-lg border border-border bg-background/60 px-3 py-2 text-sm"
      />
      <div className="flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={!group} className={chip(!group)} onClick={() => setGroup(undefined)}>All</button>
        {GLOSSARY_GROUPS.map((g) => (
          <button key={g} type="button" aria-pressed={group === g} className={chip(group === g)} onClick={() => setGroup(group === g ? undefined : g)}>{g}</button>
        ))}
      </div>
      {found.length === 0 && <p className="text-sm text-muted">No rule matches that search.</p>}
      <dl className="grid gap-x-6 gap-y-4 text-sm md:grid-cols-2">
        {found.map((e) => (
          <div key={`${e.group}-${e.term}`} className="min-w-0">
            <dt className="font-semibold">
              {e.term} <span className="text-xs font-normal text-muted">· {e.group}</span>
            </dt>
            <dd className="text-muted">
              {e.text}
              {e.rows && (
                <ul className="mt-1 flex flex-col gap-0.5 text-xs">
                  {e.rows.map(([k, v]) => <li key={k}><span className="font-semibold text-foreground">{k}:</span> {v}</li>)}
                </ul>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
