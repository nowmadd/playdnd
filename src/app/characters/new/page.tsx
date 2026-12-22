import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CharacterWizard, type WizardStart } from "@/components/wizard/CharacterWizard";
import { getCampaign } from "@/lib/campaigns";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "New character" };

// ?level=5 starts the wizard at that level; ?campaign=<id> makes the character for a campaign, at its starting level.
export default function NewCharacterPage({ searchParams }: PageProps<"/characters/new">) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-bold">Create a character</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-surface" />}>
        <WizardGate searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function WizardGate({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [query, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) {
    return (
      <p className="text-muted">
        <Link href="/signin" className="text-accent underline">Sign in</Link> to create and save a character.
      </p>
    );
  }
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  let start: WizardStart | undefined;
  const campaignId = one(query.campaign);
  const campaign = campaignId ? await getCampaign(user.id, campaignId) : null;
  if (campaign && campaign.dm.userId !== user.id) {
    start = { level: campaign.startLevel, extraGold: campaign.extraGold, campaignId: campaign.id, campaignName: campaign.name };
  } else {
    const level = Number(one(query.level));
    if (Number.isInteger(level) && level >= 1 && level <= 20) start = { level, extraGold: false };
  }
  return <CharacterWizard start={start} />;
}
