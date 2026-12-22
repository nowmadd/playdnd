import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { InstallApp } from "@/components/InstallApp";
import { JoinCampaignForm, StartCampaignForm } from "@/components/vtt/CampaignForms";
import { listCampaigns } from "@/lib/campaigns";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Campaigns" };

export default function CampaignsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-bold">Campaigns</h1>
      <InstallApp />
      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-surface" />}>
        <Campaigns />
      </Suspense>
    </div>
  );
}

async function Campaigns() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-muted">
        <Link href="/signin" className="text-accent underline">Sign in</Link> to run or join a campaign.
      </p>
    );
  }
  const campaigns = await listCampaigns(user.id);
  return (
    <>
      {campaigns.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((c) => {
            const dm = c.dm.userId === user.id;
            return (
              <li key={c.id}>
                <Link href={`/campaigns/${c.id}`} className="block rounded-xl border border-border bg-surface p-4 hover:border-accent">
                  <span className="block truncate font-display text-xl font-semibold">{c.name}</span>
                  <span className="mt-1 block text-sm text-muted">
                    {dm ? "You're the DM" : `DM: ${c.dm.name}`} · {c.members.length} {c.members.length === 1 ? "player" : "players"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-muted">No campaigns yet. Start one, or join with an invite from your DM.</p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <StartCampaignForm />
        <JoinCampaignForm />
      </div>
    </>
  );
}
