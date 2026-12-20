import Link from "next/link";
import { signOut } from "@/auth";
import { getCurrentUser } from "@/lib/session";

export async function UserMenu() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <Link href="/signin" className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-background hover:bg-accent-strong">
        Sign in
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      {user.image && (
        // eslint-disable-next-line @next/next/no-img-element -- provider avatars come from many domains
        <img src={user.image} alt="" className="h-7 w-7 rounded-full" referrerPolicy="no-referrer" />
      )}
      <span className="hidden text-muted sm:inline">{user.name}</span>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <button className="text-muted hover:text-foreground">Sign out</button>
      </form>
    </div>
  );
}
