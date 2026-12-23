import type { NextRequest } from "next/server";
import { getCampaign } from "@/lib/campaigns";
import { getPortrait } from "@/lib/characters";
import { imageResponse } from "@/lib/serveImage";
import { getCurrentUser } from "@/lib/session";

/** A character's portrait for its token, for everyone at the table it plays at. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/campaigns/[id]/portraits/[characterId]">) {
  const [{ id, characterId }, user] = await Promise.all([ctx.params, getCurrentUser()]);
  if (!user) return new Response("Please sign in again.", { status: 401 });
  const campaign = await getCampaign(user.id, id);
  if (!campaign || !campaign.members.some((m) => m.characterId === characterId)) return new Response("Not found", { status: 404 });
  return imageResponse(await getPortrait(characterId));
}
