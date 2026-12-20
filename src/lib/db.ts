import "server-only";
import { MongoClient, type Db } from "mongodb";

// One MongoClient per server instance. On Vercel, a warm function reuses it;
// in development, it survives hot reloads via globalThis.
const globalForMongo = globalThis as unknown as { _mongoClient?: MongoClient };

/** Created lazily so `next build` works without MONGODB_URI set. */
export function getMongoClient(): MongoClient {
  if (!globalForMongo._mongoClient) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set. Copy .env.example to .env.local and fill it in.");
    globalForMongo._mongoClient = new MongoClient(uri, { appName: "playdnd" });
  }
  return globalForMongo._mongoClient;
}

export function getDb(): Db {
  return getMongoClient().db(process.env.MONGODB_DB || "playdnd");
}
