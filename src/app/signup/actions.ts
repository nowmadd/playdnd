"use server";

import { registrationSchema, resendCode, startRegistration, verifyRegistration, type Result } from "@/lib/auth/accounts";

export async function register(input: { username: string; email: string; password: string }): Promise<Result<{ email: string }>> {
  const parsed = registrationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your details." };
  const result = await startRegistration(parsed.data);
  return result.ok ? { ok: true, email: parsed.data.email } : result;
}

export async function verifyEmail(email: string, code: string) {
  return verifyRegistration(String(email), String(code));
}

export async function resendVerification(email: string) {
  return resendCode(String(email));
}
