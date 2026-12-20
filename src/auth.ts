import { MongoDBAdapter } from "@auth/mongodb-adapter";
import NextAuth from "next-auth";
import Discord from "next-auth/providers/discord";
import Google from "next-auth/providers/google";
import { getMongoClient } from "@/lib/db";

// Provider keys come from AUTH_DISCORD_ID / AUTH_DISCORD_SECRET and
// AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET. AUTH_SECRET signs session cookies.
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: MongoDBAdapter(() => getMongoClient(), { databaseName: process.env.MONGODB_DB || "playdnd" }),
  providers: [Discord, Google],
  session: { strategy: "database" },
  callbacks: {
    session({ session, user }) {
      session.user.id = user.id;
      return session;
    },
  },
});
