import type { NextRequest } from "next/server";
import { getCampaign } from "@/lib/campaigns";
import { tableToken } from "@/lib/realtime";
import { getCurrentUser } from "@/lib/session";

/** An Ably token for the table page: listen to this campaign's "table changed" channel, nothing else. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/campaigns/[id]/realtime">) {
  const [{ id }, user] = await Promise.all([ctx.params, getCurrentUser()]);
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const campaign = await getCampaign(user.id, id);
  if (!campaign) return Response.json({ error: "You're not at this table." }, { status: 404 });
  const token = await tableToken(campaign.id, user.id);
  if (!token) return Response.json({ error: "Live updates aren't set up." }, { status: 503 });
  return Response.json(token, { headers: { "Cache-Control": "no-store" } });
}
