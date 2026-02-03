import * as lancedb from "@lancedb/lancedb";
import type { MessageChunk } from "./parser.js";

const TABLE_NAME = "messages";

export interface StoredMessage extends MessageChunk {
  embedding: number[];
}

export async function initDatabase(
  dbPath: string
): Promise<lancedb.Connection> {
  const db = await lancedb.connect(dbPath);
  return db;
}

export async function storeMessages(
  db: lancedb.Connection,
  messages: StoredMessage[]
): Promise<void> {
  if (messages.length === 0) return;

  const data = messages.map((m) => ({
    id: m.id,
    conversation: m.conversation,
    text: m.text,
    timestamp: m.timestamp || "",
    participants: m.participants.join(", "),
    vector: m.embedding,
  }));

  const tables = await db.tableNames();

  if (tables.includes(TABLE_NAME)) {
    await db.dropTable(TABLE_NAME);
  }

  await db.createTable(TABLE_NAME, data);
}

export async function searchMessages(
  db: lancedb.Connection,
  queryEmbedding: number[],
  limit: number = 5,
  nameFilter?: string
): Promise<StoredMessage[]> {
  const table = await db.openTable(TABLE_NAME);

  let query = table.vectorSearch(queryEmbedding);

  if (nameFilter) {
    query = query.where(`conversation LIKE '%${nameFilter}%'`);
  }

  const results = await query.limit(limit).toArray();

  return results.map((r) => ({
    id: r.id as string,
    conversation: r.conversation as string,
    text: r.text as string,
    timestamp: r.timestamp as string,
    participants: (r.participants as string).split(", "),
    embedding: r.vector as number[],
  }));
}

export async function getAllConversationNames(
  db: lancedb.Connection
): Promise<string[]> {
  const table = await db.openTable(TABLE_NAME);
  const results = await table.query().limit(10000).toArray();
  const names = [...new Set(results.map((r) => r.conversation as string))];
  return names.filter((n) => !n.startsWith("+") && !n.includes("@"));
}

export async function hasMessages(db: lancedb.Connection): Promise<boolean> {
  const tables = await db.tableNames();
  return tables.includes(TABLE_NAME);
}
