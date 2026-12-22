"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  addEvent,
  createCampaign,
  deleteCampaign,
  getCampaign,
  joinCampaign,
  leaveCampaign,
  removeMember,
  renameCampaign,
  resetInvite,
  setMemberCharacter,
  setStartLevel,
} from "@/lib/campaigns";
import { getCharacter } from "@/lib/characters";
import { getCurrentUser } from "@/lib/session";
import { describeRoll, rollExpression } from "@/lib/vtt/dice";
import { campaignNameSchema, inviteCodeSchema, messageSchema, type TableEvent } from "@/lib/vtt/table";

export type FormState = { error?: string };
type Result = { ok: true } | { ok: false; error: string };

const signedOut = "Please sign in again.";

export async function startCampaign(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: signedOut };
  const name = campaignNameSchema.safeParse(form.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };
  const id = await createCampaign(user, name.data);
  revalidatePath("/campaigns");
  redirect(`/campaigns/${id}`);
}

/** Join with a pasted code or link. */
export async function joinWithCode(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: signedOut };
  // Accept a whole invite link as well as the bare code.
  const raw = String(form.get("code") ?? "").trim().split("/").filter(Boolean).pop() ?? "";
  const code = inviteCodeSchema.safeParse(raw);
  if (!code.success) return { error: code.error.issues[0].message };
  const result = await joinCampaign(user, code.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/campaigns");
  redirect(`/campaigns/${result.id}`);
}

export async function leaveTable(id: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  await leaveCampaign(user, String(id));
  revalidatePath("/campaigns");
  redirect("/campaigns");
}

export async function removePlayer(id: string, memberId: string): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: signedOut };
  if (!(await removeMember(user, String(id), String(memberId)))) return { ok: false, error: "Only the DM can remove players." };
  return { ok: true };
}

/** Bring one of your characters to the table, or none (null). */
export async function chooseCharacter(id: string, characterId: string | null): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: signedOut };
  const campaign = await getCampaign(user.id, String(id));
  if (!campaign) return { ok: false, error: "This campaign no longer exists." };
  if (campaign.dm.userId === user.id) return { ok: false, error: "The DM runs the table and doesn't bring a character." };
  let name: string | undefined;
  if (characterId) {
    const character = await getCharacter(user.id, String(characterId));
    if (!character) return { ok: false, error: "That character isn't yours." };
    name = character.name;
  }
  if (!(await setMemberCharacter(user.id, String(id), characterId ? String(characterId) : null))) return { ok: false, error: "You're not at this table any more." };
  await addEvent(String(id), { userId: user.id, name: user.name, kind: "system", text: name ? `${user.name} brings ${name} to the table.` : `${user.name} has no character at the table now.` });
  return { ok: true };
}

export async function renameTable(id: string, raw: string): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: signedOut };
  const name = campaignNameSchema.safeParse(raw);
  if (!name.success) return { ok: false, error: name.error.issues[0].message };
  if (!(await renameCampaign(user.id, String(id), name.data))) return { ok: false, error: "Only the DM can rename the campaign." };
  revalidatePath("/campaigns");
  return { ok: true };
}

/** The DM sets the level new characters start at for this campaign. */
export async function setCampaignStart(id: string, level: number, extraGold: boolean): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: signedOut };
  if (!Number.isInteger(level) || level < 1 || level > 20) return { ok: false, error: "Pick a level from 1 to 20." };
  if (!(await setStartLevel(user.id, String(id), level, !!extraGold))) return { ok: false, error: "Only the DM can set the starting level." };
  await addEvent(String(id), { userId: user.id, name: user.name, kind: "system", text: `New characters start at level ${level}${level >= 5 && extraGold ? ", with extra starting money" : ""}.` });
  return { ok: true };
}

export async function newInviteLink(id: string): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: signedOut };
  if (!(await resetInvite(user.id, String(id)))) return { ok: false, error: "Only the DM can change the invite link." };
  revalidatePath(`/campaigns/${id}`);
  return { ok: true };
}

export async function endCampaign(id: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  await deleteCampaign(user.id, String(id));
  revalidatePath("/campaigns");
  redirect("/campaigns");
}

/**
 * Post a chat line or a roll. Dice are rolled here on the server, so nobody can fake a result.
 * Players can whisper to the DM; the DM can whisper to a player or roll where only they see it.
 */
export async function sendToTable(id: string, raw: unknown): Promise<{ ok: true; event: TableEvent } | { ok: false; error: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: signedOut };
  const parsed = messageSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const campaign = await getCampaign(user.id, String(id));
  if (!campaign) return { ok: false, error: "This campaign no longer exists." };
  const isDm = campaign.dm.userId === user.id;
  const { kind, text, label, to } = parsed.data;
  if (to && to !== "dm" && !(isDm && campaign.members.some((m) => m.userId === to))) return { ok: false, error: "Players can only whisper to the DM." };

  if (kind === "chat") {
    const event = await addEvent(campaign.id, { userId: user.id, name: user.name, kind, text, to });
    return { ok: true, event };
  }
  const roll = rollExpression(text, (sides) => randomInt(1, sides + 1));
  if ("error" in roll) return { ok: false, error: roll.error };
  const event = await addEvent(campaign.id, { userId: user.id, name: user.name, kind, text: describeRoll(roll), roll, label, to });
  return { ok: true, event };
}
