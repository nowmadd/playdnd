"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { signIn } from "@/auth";

export type LoginState = { error?: string };

export async function loginWithPassword(_prev: LoginState, formData: FormData): Promise<LoginState> {
  try {
    await signIn("credentials", {
      username: String(formData.get("username") ?? ""),
      password: String(formData.get("password") ?? ""),
      redirectTo: "/characters",
    });
    return {};
  } catch (error) {
    if (error instanceof CredentialsSignin) {
      return {
        error:
          error.code === "locked"
            ? "Too many failed attempts. Try again in 15 minutes."
            : "Wrong username or password. Just signed up? Verify your email first.",
      };
    }
    if (error instanceof AuthError) return { error: "Sign-in failed. Please try again." };
    throw error; // includes the redirect thrown on success
  }
}

export async function signInWithProvider(provider: "discord" | "google") {
  await signIn(provider, { redirectTo: "/characters" });
}
