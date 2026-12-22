import type { NextRequest } from "next/server";
import { getCharacter } from "@/lib/characters";
import { getCurrentUser } from "@/lib/session";

/** The owner's whole character, for opening the full sheet over the game screen without leaving it. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/characters/[id]/sheet">) {
  const [{ id }, user] = await Promise.all([ctx.params, getCurrentUser()]);
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const character = await getCharacter(user.id, id);
  if (!character) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(character, { headers: { "Cache-Control": "no-store" } });
}
