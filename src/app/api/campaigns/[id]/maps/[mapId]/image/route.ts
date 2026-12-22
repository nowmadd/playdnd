import type { NextRequest } from "next/server";
import { z } from "zod";
import { getCampaign } from "@/lib/campaigns";
import { getMapImage, mapTokens, setMapImage } from "@/lib/maps";
import { getCurrentUser } from "@/lib/session";
import { MAX_IMAGE_CHARS, gridForImage, imageUploadSchema } from "@/lib/vtt/map";

type Ctx = RouteContext<"/api/campaigns/[id]/maps/[mapId]/image">;

/** The map's image, for the campaign's DM and players. The URL carries the image version, so it can be cached. */
export async function GET(_req: NextRequest, ctx: Ctx) {
  const [{ id, mapId }, user] = await Promise.all([ctx.params, getCurrentUser()]);
  if (!user) return new Response("Please sign in again.", { status: 401 });
  const campaign = await getCampaign(user.id, id);
  if (!campaign) return new Response("Not found", { status: 404 });
  // Players only get the map being shown; the DM gets any of them.
  if (campaign.dm.userId !== user.id && campaign.activeMapId !== mapId) return new Response("Not found", { status: 404 });
  const image = await getMapImage(campaign.id, mapId);
  if (!image) return new Response("Not found", { status: 404 });
  const [, type, data] = image.dataUrl.match(/^data:(image\/[a-z]+);base64,([\s\S]*)$/) ?? [];
  if (!type || !data) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(data, "base64"), {
    headers: { "Content-Type": type, "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}

const uploadSchema = imageUploadSchema.extend({ squaresAcross: z.number().int().min(1).max(120) });

/** The DM uploads a (shrunk) image and says how many squares wide it is; the grid is fitted to it. */
export async function POST(request: NextRequest, ctx: Ctx) {
  const [{ id, mapId }, user] = await Promise.all([ctx.params, getCurrentUser()]);
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_IMAGE_CHARS + 10_000) return Response.json({ error: "That image is too large. Try a smaller file." }, { status: 413 });
  const campaign = await getCampaign(user.id, id);
  if (!campaign || campaign.dm.userId !== user.id) return Response.json({ error: "Only the DM can change maps." }, { status: 403 });
  const parsed = uploadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const map = await mapTokens(campaign.id, mapId);
  if (!map) return Response.json({ error: "That map no longer exists." }, { status: 404 });
  const { dataUrl, width, height, squaresAcross } = parsed.data;
  const grid = { ...gridForImage(width, height, squaresAcross), offsetX: 0, offsetY: 0, showGrid: map.showGrid };
  if (!(await setMapImage(campaign.id, mapId, dataUrl, width, height, grid))) return Response.json({ error: "That map no longer exists." }, { status: 404 });
  return Response.json({ ok: true });
}
