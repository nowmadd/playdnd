import "server-only";
// Push "this table changed" to everyone at it, through Ably, so screens refresh at once instead of
// waiting for their next check. The message carries no game data: each screen fetches the table the
// usual way, which keeps hidden tokens and whispers private. Without ABLY_API_KEY nothing is sent
// and screens keep checking every few seconds.
import { after } from "next/server";
import { createHttpClient, type PubSubHttpClient, type TokenRequest } from "@ably/pubsub-server";

export const tableChannel = (campaignId: string) => `table:${campaignId}`;

// The server side of Ably (@ably/pubsub-server): with an API key it isn't counted as a user.
let rest: PubSubHttpClient | null | undefined;
function client(): PubSubHttpClient | null {
  if (rest === undefined) rest = process.env.ABLY_API_KEY ? createHttpClient({ key: process.env.ABLY_API_KEY }) : null;
  return rest;
}

export const realtimeEnabled = () => !!process.env.ABLY_API_KEY;

// Changes made during one request go out together, once the response has been sent.
const pending = new Set<string>();
const pendingCharacters = new Set<string>();
let scheduled = false;

async function flush() {
  scheduled = false;
  const ably = client();
  // A character change reaches every table the character plays at.
  if (pendingCharacters.size) {
    const characterIds = [...pendingCharacters];
    pendingCharacters.clear();
    const { campaignIdsWithCharacter } = await import("./campaigns");
    for (const ids of await Promise.all(characterIds.map((id) => campaignIdsWithCharacter(id).catch(() => [])))) for (const id of ids) pending.add(id);
  }
  const ids = [...pending];
  pending.clear();
  if (!ably) return;
  await Promise.all(
    ids.map((id) =>
      ably.channels
        .get(tableChannel(id))
        .publish("changed", null)
        .catch(() => undefined),
    ),
  );
}

/** Tell everyone at these campaigns' tables to refresh. Best-effort: polling still catches up. */
export function notifyTables(...campaignIds: (string | undefined | null)[]) {
  if (!client()) return;
  for (const id of campaignIds) if (id) pending.add(String(id));
  schedule();
}

/** A character changed: refresh the tables it plays at. */
export function notifyCharacterTables(characterId: string) {
  if (!client()) return;
  pendingCharacters.add(String(characterId));
  schedule();
}

function schedule() {
  if (scheduled || (!pending.size && !pendingCharacters.size)) return;
  scheduled = true;
  try {
    after(flush);
  } catch {
    // Outside a request (scripts, tests): send now.
    void flush();
  }
}

/** A token that lets a member listen to their campaign's channel, and nothing else. */
export async function tableToken(campaignId: string, userId: string): Promise<TokenRequest | null> {
  const ably = client();
  if (!ably) return null;
  return ably.auth.createTokenRequest({ clientId: userId, capability: { [tableChannel(campaignId)]: ["subscribe"] }, ttl: 60 * 60 * 1000 });
}
