"use client";

import { useState, useTransition } from "react";
import { sendToTable } from "@/app/campaigns/actions";
import type { ChatRoll, RollChoice } from "@/lib/vtt/manualRolls";

/**
 * Post rolls to the table chat (By hand and Map and turns only): everyone sees the dice, and people
 * apply the result themselves. A line with no dice (a save with no damage) goes as a chat line.
 */
export function useChatRolls(campaignId: string, onChanged: () => void) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const post = (rolls: ChatRoll[], opts: { hidden?: boolean; text?: string } = {}) =>
    start(async () => {
      const to = opts.hidden ? "dm" : undefined;
      const sends = rolls.length ? rolls.map((r) => ({ kind: "roll" as const, text: r.text, label: r.label, to })) : opts.text ? [{ kind: "chat" as const, text: opts.text, to }] : [];
      for (const s of sends) {
        const r = await sendToTable(campaignId, s);
        if (!r.ok) {
          setError(r.error);
          break;
        }
        setError(undefined);
      }
      onChanged();
    });
  return { post, pending, error };
}

const chip = (on: boolean) => `rounded-md border px-2 py-1 text-xs ${on ? "border-accent bg-accent text-background" : "border-border hover:border-accent"}`;

/** Advantage, Normal or Disadvantage for the next d20 rolled from a button. */
export function RollChoiceChips({ value, onChange }: { value: RollChoice; onChange: (c: RollChoice) => void }) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Advantage">
      <button type="button" className={chip(value === "advantage")} onClick={() => onChange(value === "advantage" ? undefined : "advantage")}>Advantage</button>
      <button type="button" className={chip(!value)} onClick={() => onChange(undefined)}>Normal</button>
      <button type="button" className={chip(value === "disadvantage")} onClick={() => onChange(value === "disadvantage" ? undefined : "disadvantage")}>Disadvantage</button>
    </div>
  );
}
