import type { NextRequest } from "next/server";
import { z } from "zod";
import { getCampaign } from "@/lib/campaigns";
import { portraitSchema } from "@/lib/character/schema";
import { mapTokens } from "@/lib/maps";
import { getCurrentUser } from "@/lib/session";
import { setMonsterImage, setOneTokenImage } from "@/lib/tokenImages";

const schema = z.object({
  mapId: z.string().max(40),
  tokenId: z.string().max(40),
  /** A shrunk JPEG, PNG or WebP, or null to remove the picture. */
  dataUrl: portraitSchema.nullable(),
  /** For a monster: every token of that monster in the campaign, now and later. */
  allOfKind: z.boolean().default(false),
});

/** The DM sets or removes a token's picture. A character's token shows its portrait instead. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/campaigns/[id]/token-images">) {
  const [{ id }, user] = await Promise.all([ctx.params, getCurrentUser()]);
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (Number(request.headers.get("content-length") ?? 0) > 320_000) return Response.json({ error: "That image is too large. Try a smaller file." }, { status: 413 });
  const campaign = await getCampaign(user.id, id);
  if (!campaign || campaign.dm.userId !== user.id) return Response.json({ error: "Only the DM sets token pictures." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const { mapId, tokenId, dataUrl, allOfKind } = parsed.data;
  const token = (await mapTokens(campaign.id, mapId))?.tokens.find((t) => t.id === tokenId);
  if (!token) return Response.json({ error: "That token is gone." }, { status: 404 });
  if (token.characterId) return Response.json({ error: "A character's token shows its portrait: change it on the character sheet." }, { status: 400 });
  if (allOfKind && token.monsterId) await setMonsterImage(campaign.id, token.monsterId, dataUrl);
  else if (!(await setOneTokenImage(campaign.id, mapId, tokenId, dataUrl))) return Response.json({ error: "That token is gone." }, { status: 404 });
  return Response.json({ ok: true });
}
