"use client";

import { useState, useTransition } from "react";
import { dismissPrompt } from "@/app/campaigns/combatActions";
import type { MapView } from "@/lib/vtt/map";
import type { CombatView } from "@/lib/vtt/table";
import type { Targeting } from "./TokenPanel";
import { useMonster } from "./useMonster";

/** For the DM: monsters that may take an Opportunity Attack on someone leaving their reach. */
export function OpportunityList({ campaignId, map, prompts, onTarget, onChanged }: { campaignId: string; map: MapView; prompts: CombatView["prompts"]; onTarget: (t: Targeting) => void; onChanged: () => void }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">Opportunity Attacks</h3>
      {prompts.map((p) => (
        <Prompt key={p.id} campaignId={campaignId} map={map} prompt={p} onTarget={onTarget} onChanged={onChanged} />
      ))}
    </section>
  );
}

function Prompt({ campaignId, map, prompt, onTarget, onChanged }: { campaignId: string; map: MapView; prompt: CombatView["prompts"][number]; onTarget: (t: Targeting) => void; onChanged: () => void }) {
  const attacker = map.tokens.find((t) => t.id === prompt.attacker);
  const target = map.tokens.find((t) => t.id === prompt.target);
  const monster = useMonster(attacker?.monsterId);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const melee = (monster?.rolls ?? []).filter((r) => r.kind === "attack" && r.melee && r.section !== "legendary").slice(0, 4);
  if (!attacker || !target) return null;
  return (
    <div className="rounded-lg border border-accent/60 bg-surface/95 p-2 text-sm shadow-xl backdrop-blur">
      <p>
        <b>{target.name}</b> leaves the reach of <b>{attacker.name}</b>.
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {melee.map((r) => (
          <button key={r.name} onClick={() => onTarget({ kind: "attack", attacker: attacker.id, attack: r.name, label: `Opportunity Attack: ${r.name}`, target: target.id })} className="rounded-md bg-accent px-2.5 py-1.5 text-xs font-semibold text-background">
            {r.name}
          </button>
        ))}
        <button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await dismissPrompt(campaignId, prompt.id);
              setError(r.ok ? undefined : r.error);
              onChanged();
            })
          }
          className="rounded-md border border-border px-2.5 py-1.5 text-xs hover:border-accent"
        >
          Let it go
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
}
