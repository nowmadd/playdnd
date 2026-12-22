import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { JoinCampaignForm } from "@/components/vtt/CampaignForms";
import { findInvite } from "@/lib/campaigns";
import { getCurrentUser } from "@/lib/session";
import { inviteCodeSchema } from "@/lib/vtt/table";

export const metadata: Metadata = { title: "Join a campaign" };

/** An invite link. Joining takes a click (a link preview or prefetch never joins anyone). */
export default function JoinPage({ params }: PageProps<"/join/[code]">) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-surface" />}>
        <Invite params={params} />
      </Suspense>
    </div>
  );
}

async function Invite({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, user] = await Promise.all([params, getCurrentUser()]);
  if (!user) {
    return (
      <p className="text-muted">
        <Link href="/signin" className="text-accent underline">Sign in</Link> or create an account, then open the invite link again.
      </p>
    );
  }
  const parsed = inviteCodeSchema.safeParse(code);
  const invite = parsed.success ? await findInvite(parsed.data) : null;
  if (!invite) return <p className="text-muted">This invite isn&apos;t valid any more. Ask your DM for a new link.</p>;
  if (invite.dmId === user.id || invite.members.includes(user.id)) redirect(`/campaigns/${invite.id}`);
  return (
    <>
      <h1 className="font-display text-3xl font-bold">{invite.name}</h1>
      <p className="text-muted">
        {invite.dmName} invited you to play. {invite.members.length} {invite.members.length === 1 ? "player is" : "players are"} at the table.
      </p>
      {invite.full ? <p className="text-danger">This campaign is full.</p> : <JoinCampaignForm code={code} />}
    </>
  );
}
