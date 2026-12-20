import "server-only";
import { io } from "next/cache";
import { auth } from "@/auth";

export interface SessionUser {
  id: string;
  name: string;
  image?: string;
}

/** The signed-in user, or null. Reads cookies, so call it inside a <Suspense> boundary. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  // Auth.js uses crypto before it reads cookies; tell Next.js this runs per request, not at prerender.
  await io();
  const session = await auth();
  const user = session?.user;
  if (!user?.id) return null;
  return { id: user.id, name: user.name ?? "Adventurer", image: user.image ?? undefined };
}
