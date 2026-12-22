import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { loadTable } from "@/lib/vtt/load";

/** Polled by the table page: new log lines since `since`, the party and the member list. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/campaigns/[id]/table">) {
  const [{ id }, user] = await Promise.all([ctx.params, getCurrentUser()]);
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const sinceRaw = request.nextUrl.searchParams.get("since");
  const since = sinceRaw && !Number.isNaN(Date.parse(sinceRaw)) ? new Date(sinceRaw) : undefined;
  const state = await loadTable(user.id, id, since, request.nextUrl.searchParams.get("map") ?? undefined);
  if (!state) return Response.json({ error: "This campaign no longer exists, or you're not at its table." }, { status: 404 });
  return Response.json(state, { headers: { "Cache-Control": "no-store" } });
}
