import "server-only";
import { promises as dnsPromises, setServers } from "node:dns";
import { MongoClient, type Db } from "mongodb";

// One MongoClient per server instance. On Vercel, a warm function reuses it;
// in development, it survives hot reloads via globalThis.
const globalForMongo = globalThis as unknown as { _mongoClient?: MongoClient };

/**
 * Optional, for local machines where Node can't read the system DNS settings
 * (mongodb+srv lookups then fail with "querySrv ECONNREFUSED"). Not needed on Vercel.
 * Applied each time a client is created, so editing .env.local takes effect without a restart.
 */
function applyDnsOverride() {
  const servers = process.env.DNS_SERVERS?.split(",").map((s) => s.trim()).filter(Boolean);
  if (!servers?.length) return;
  // Both resolvers: inside Next.js they don't share settings, and the MongoDB driver uses the promise one.
  setServers(servers);
  dnsPromises.setServers(servers);
}

/** Created lazily so `next build` works without MONGODB_URI set. */
export function getMongoClient(): MongoClient {
  if (!globalForMongo._mongoClient) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set. Copy .env.example to .env.local and fill it in.");
    applyDnsOverride();
    const client = new MongoClient(uri, { appName: "playdnd" });
    globalForMongo._mongoClient = client;
    // A client that fails to connect closes itself for good. Forget it so the next
    // request builds a fresh one instead of failing with "Topology is closed".
    const forget = () => {
      if (globalForMongo._mongoClient === client) globalForMongo._mongoClient = undefined;
    };
    client.connect().catch(forget);
    client.once("topologyClosed", forget);
  }
  return globalForMongo._mongoClient;
}

export function getDb(): Db {
  return getMongoClient().db(process.env.MONGODB_DB || "playdnd");
}
