"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { characterInputSchema } from "@/lib/character/schema";
import { validateCharacter } from "@/lib/character/rules";
import { insertCharacter, removeCharacter } from "@/lib/characters";
import { getCurrentUser } from "@/lib/session";

export type SaveResult = { ok: false; errors: string[] };

/** Validate on the server (never trust the browser) and save. Redirects to the sheet on success. */
export async function saveCharacter(raw: unknown): Promise<SaveResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, errors: ["Please sign in to save your character."] };

  const parsed = characterInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((i) => i.message) };

  const ruleErrors = validateCharacter(parsed.data);
  if (ruleErrors.length) return { ok: false, errors: ruleErrors.map((e) => e.message) };

  const id = await insertCharacter(user.id, parsed.data);
  revalidatePath("/characters");
  redirect(`/characters/${id}`);
}

export async function deleteCharacter(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/characters");
  const id = String(formData.get("id") ?? "");
  await removeCharacter(user.id, id);
  revalidatePath("/characters");
  redirect("/characters");
}
