import { writeFile } from "fs/promises";
import { join } from "path";
import { parseExportDirectory } from "../lib/parser.js";
import { generateEmbeddings } from "../lib/embeddings.js";
import { initDatabase, storeMessages } from "../lib/vectordb.js";
import type { MessageChunk } from "../lib/parser.js";

interface IngestOptions {
  input: string;
  db: string;
}

export async function ingestCommand(options: IngestOptions): Promise<void> {
  console.log("Ingesting messages...");
  console.log(`Input directory: ${options.input}`);
  console.log(`Database path: ${options.db}`);

  try {
    console.log("\n[1/4] Parsing exported messages...");
    const { chunks, conversationMapping } = await parseExportDirectory(
      options.input
    );
    console.log(`Found ${chunks.length} message chunks`);

    const mappingPath = join(options.input, "contact_mapping.json");
    await writeFile(mappingPath, JSON.stringify(conversationMapping, null, 2));
    console.log(`Saved contact mapping to ${mappingPath}`);

    if (chunks.length === 0) {
      console.log("No messages found. Run 'imsg export' first.");
      return;
    }

    console.log("\n[2/4] Initializing vector database...");
    const db = await initDatabase(options.db);

    console.log("\n[3/4] Generating embeddings...");
    const chunksWithEmbeddings = await generateEmbeddingsForChunks(chunks);

    console.log("\n[4/4] Storing in database...");
    await storeMessages(db, chunksWithEmbeddings);

    console.log("\nIngestion complete!");
    console.log(`Stored ${chunksWithEmbeddings.length} message chunks`);
  } catch (error) {
    if (error instanceof Error) {
      console.error(`Ingestion failed: ${error.message}`);
    }
    process.exit(1);
  }
}

async function generateEmbeddingsForChunks(
  chunks: MessageChunk[]
): Promise<(MessageChunk & { embedding: number[] })[]> {
  const batchSize = 200;
  const results: (MessageChunk & { embedding: number[] })[] = [];
  const startTime = Date.now();

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const texts = batch.map((c) => c.text);
    const embeddings = await generateEmbeddings(texts);

    for (let j = 0; j < batch.length; j++) {
      results.push({
        ...batch[j],
        embedding: embeddings[j],
      });
    }

    const progress = Math.min(i + batchSize, chunks.length);
    const elapsed = (Date.now() - startTime) / 1000;
    const rate = progress / elapsed;
    const remaining = Math.round((chunks.length - progress) / rate);
    process.stdout.write(
      `\rProcessed ${progress}/${chunks.length} chunks (~${remaining}s remaining)`
    );
  }
  console.log();

  return results;
}
