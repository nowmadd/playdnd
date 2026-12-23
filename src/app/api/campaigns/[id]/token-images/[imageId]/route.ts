import type { NextRequest } from "next/server";
import { getCampaign } from "@/lib/campaigns";
import { imageResponse } from "@/lib/serveImage";
import { getCurrentUser } from "@/lib/session";
import { getTokenImage } from "@/lib/tokenImages";

/** A token's picture, for everyone at the table. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/campaigns/[id]/token-images/[imageId]">) {
  const [{ id, imageId }, user] = await Promise.all([ctx.params, getCurrentUser()]);
  if (!user) return new Response("Please sign in again.", { status: 401 });
  const campaign = await getCampaign(user.id, id);
  if (!campaign) return new Response("Not found", { status: 404 });
  return imageResponse(await getTokenImage(campaign.id, imageId));
}
