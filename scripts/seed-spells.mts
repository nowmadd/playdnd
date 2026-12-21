// Copies the spell list from src/lib/rules into MongoDB's `spells` collection.
// Run with: npm run seed:spells   (reads .env.local)
//
// The code is the source of truth: re-running updates every core spell and
// removes core spells that were deleted from the code. Documents with another
// `source` (e.g. future homebrew) are never touched.
import { promises as dnsPromises, setServers } from "node:dns";
import { MongoClient } from "mongodb";
import { SPELLS } from "../src/lib/rules/spells";

process.loadEnvFile(".env.local");
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set in .env.local");

const dns = process.env.DNS_SERVERS?.split(",").map((s) => s.trim()).filter(Boolean);
if (dns?.length) {
  setServers(dns);
  dnsPromises.setServers(dns);
}

const client = new MongoClient(uri, { appName: "playdnd-seed" });
try {
  const spells = client.db(process.env.MONGODB_DB || "playdnd").collection("spells");
  await Promise.all([
    spells.createIndex({ id: 1 }, { unique: true }),
    spells.createIndex({ level: 1, classes: 1 }),
    spells.createIndex({ name: "text", summary: "text" }),
  ]);

  const now = new Date();
  const result = await spells.bulkWrite(
    SPELLS.map((spell) => ({
      updateOne: {
        filter: { id: spell.id },
        update: { $set: { ...spell, source: "core", updatedAt: now } },
        upsert: true,
      },
    })),
  );
  const removed = await spells.deleteMany({ source: "core", id: { $nin: SPELLS.map((s) => s.id) } });
  const total = await spells.countDocuments({ source: "core" });
  console.log(`Spells: ${result.upsertedCount} added, ${result.modifiedCount} updated, ${removed.deletedCount} removed. ${total} core spells in the database.`);
} finally {
  await client.close();
}
