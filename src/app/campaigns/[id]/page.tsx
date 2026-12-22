import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Table } from "@/components/vtt/Table";
import { listCharacters } from "@/lib/characters";
import { getCurrentUser } from "@/lib/session";
import { loadTable } from "@/lib/vtt/load";

export default function CampaignPage({ params }: PageProps<"/campaigns/[id]">) {
  return (
    <div className="flex flex-col gap-4">
      <Link href="/campaigns" className="text-sm text-muted hover:text-foreground">
        ← Campaigns
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-surface" />}>
        <CampaignTable params={params} />
      </Suspense>
    </div>
  );
}

async function CampaignTable({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  if (!user) {
    return (
      <p className="text-muted">
        <Link href="/signin" className="text-accent underline">Sign in</Link> to open this campaign.
      </p>
    );
  }
  const state = await loadTable(user.id, id);
  if (!state) notFound();
  const isDm = state.campaign.dm.userId === user.id;
  const mine = isDm ? [] : (await listCharacters(user.id)).map((c) => ({ id: c.id, name: c.name, level: c.level }));
  return <Table initial={state} me={{ id: user.id, name: user.name }} myCharacters={mine} />;
}
