import type { NextRequest } from "next/server";
import { getPlayState } from "@/lib/characters";
import { getCurrentUser } from "@/lib/session";

/** The owner's saved play state and its revision: an open sheet checks it to pick up changes made at the table. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/characters/[id]/play">) {
  const [{ id }, user] = await Promise.all([ctx.params, getCurrentUser()]);
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const state = await getPlayState(user.id, id);
  if (!state) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(state, { headers: { "Cache-Control": "no-store" } });
}
