"use client";

import { useActionState } from "react";
import { joinWithCode, startCampaign, type FormState } from "@/app/campaigns/actions";
import { inputClass } from "@/components/wizard/ui";

const button = "rounded-md bg-accent px-4 py-2 text-sm font-semibold text-background hover:bg-accent-strong disabled:opacity-50";

export function StartCampaignForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(startCampaign, {});
  return (
    <form action={action} className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
      <h2 className="font-display text-lg font-semibold">Run a campaign</h2>
      <p className="text-sm text-muted">You&apos;ll be its Dungeon Master and get a link to invite your players.</p>
      <label className="flex flex-col gap-1 text-sm">
        Campaign name
        <input name="name" required maxLength={60} placeholder="The Sunken Keep" className={inputClass} />
      </label>
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button disabled={pending} className={`${button} self-start`}>{pending ? "Starting…" : "Start campaign"}</button>
    </form>
  );
}

export function JoinCampaignForm({ code }: { code?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(joinWithCode, {});
  return (
    <form action={action} className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
      <h2 className="font-display text-lg font-semibold">{code ? "Join this campaign" : "Join a campaign"}</h2>
      {code ? (
        <input type="hidden" name="code" value={code} />
      ) : (
        <>
          <p className="text-sm text-muted">Paste the invite link or code your DM sent you.</p>
          <label className="flex flex-col gap-1 text-sm">
            Invite link or code
            <input name="code" required maxLength={200} autoComplete="off" className={inputClass} />
          </label>
        </>
      )}
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button disabled={pending} className={`${button} self-start`}>{pending ? "Joining…" : "Join"}</button>
    </form>
  );
}
