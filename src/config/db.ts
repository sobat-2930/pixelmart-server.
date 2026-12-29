import "./dns";
import { MongoClient, type Collection, type Db, type Document } from "mongodb";
import { env } from "./env";
import { ensureIndexes } from "./indexes";

const client = new MongoClient(env.MONGODB_URI, {
  serverSelectionTimeoutMS: 20000,
  connectTimeoutMS: 20000,
  family: 4,
});

let db: Db | null = null;
let connecting: Promise<Db> | null = null;

export function connectDb(): Promise<Db> {
  if (db) return Promise.resolve(db);

  if (!connecting) {
    connecting = (async () => {
      await client.connect();
      const database = client.db(env.MONGODB_DB);
      await database.command({ ping: 1 });
      await ensureIndexes(database);
      db = database;
      console.log(`MongoDB connected (database: ${database.databaseName})`);
      return database;
    })().catch((error) => {
      connecting = null;
      throw error;
    });
  }

  return connecting;
}

export function getDb(): Db {
  if (!db) throw new Error("Database is not connected yet");
  return db;
}

const collection = (name: string): Collection<Document> => getDb().collection(name);

export const collections = {
  users: () => collection("user"),
  categories: () => collection("categories"),
  products: () => collection("products"),
  orders: () => collection("orders"),
  payments: () => collection("payments"),
  reviews: () => collection("reviews"),
};

export async function closeDb(): Promise<void> {
  await client.close();
  db = null;
  connecting = null;
}