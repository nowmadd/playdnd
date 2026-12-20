import "server-only";
import { ObjectId, type WithId } from "mongodb";
import { getDb } from "./db";
import type { Character, CharacterInput } from "./character/schema";

// Data access layer for characters. Every query is scoped to the owner's
// user id, so one user can never read or change another user's characters.

interface CharacterDoc extends CharacterInput {
  userId: string;
  level: number;
  createdAt: Date;
  updatedAt: Date;
}

const collection = () => getDb().collection<CharacterDoc>("characters");

function toCharacter(doc: WithId<CharacterDoc>): Character {
  const { _id, createdAt, updatedAt, ...rest } = doc;
  delete (rest as Partial<CharacterDoc>).userId; // never send the owner id to the page
  return { ...rest, id: _id.toHexString(), createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString() };
}

export async function listCharacters(userId: string): Promise<Character[]> {
  const docs = await collection().find({ userId }).sort({ updatedAt: -1 }).limit(200).toArray();
  return docs.map(toCharacter);
}

export async function getCharacter(userId: string, id: string): Promise<Character | null> {
  if (!ObjectId.isValid(id)) return null;
  const doc = await collection().findOne({ _id: new ObjectId(id), userId });
  return doc ? toCharacter(doc) : null;
}

export async function insertCharacter(userId: string, input: CharacterInput): Promise<string> {
  const now = new Date();
  const result = await collection().insertOne({ ...input, userId, level: 1, createdAt: now, updatedAt: now });
  return result.insertedId.toHexString();
}

export async function removeCharacter(userId: string, id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const result = await collection().deleteOne({ _id: new ObjectId(id), userId });
  return result.deletedCount === 1;
}
