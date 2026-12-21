import { MongoDBAdapter } from "@auth/mongodb-adapter";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Discord from "next-auth/providers/discord";
import Google from "next-auth/providers/google";
import { authenticate, type LoginFailure } from "@/lib/auth/accounts";
import { getMongoClient } from "@/lib/db";

class LoginError extends CredentialsSignin {
  constructor(reason: LoginFailure) {
    super();
    this.code = reason;
  }
}

// Provider keys come from AUTH_DISCORD_ID / AUTH_DISCORD_SECRET and
// AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET. AUTH_SECRET signs session cookies.
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: MongoDBAdapter(() => getMongoClient(), { databaseName: process.env.MONGODB_DB || "playdnd" }),
  providers: [
    Discord,
    // Google only hands out verified emails, so a Google sign-in can safely join an
    // existing account with the same email (e.g. one made with a username and password).
    Google({ allowDangerousEmailAccountLinking: true }),
    Credentials({
      credentials: { username: {}, password: {} },
      async authorize(credentials) {
        const username = typeof credentials.username === "string" ? credentials.username : "";
        const password = typeof credentials.password === "string" ? credentials.password : "";
        if (!username || !password || password.length > 128) throw new LoginError("invalid");
        const result = await authenticate(username, password);
        if (!result.ok) throw new LoginError(result.reason);
        return result.user;
      },
    }),
  ],
  // Password logins need JWT sessions in Auth.js. Users and linked accounts still live in MongoDB.
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/signin" },
  callbacks: {
    signIn({ account, profile }) {
      // Accounts are matched by email, so never accept an email Discord hasn't verified.
      if (account?.provider === "discord" && profile?.verified !== true) return false;
      return true;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
