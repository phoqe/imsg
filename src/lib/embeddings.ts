import { Ollama } from "ollama";

const ollama = new Ollama();
const EMBEDDING_MODEL = "nomic-embed-text";
const MAX_TEXT_LENGTH = 2000;

function truncateText(text: string): string {
  if (text.length <= MAX_TEXT_LENGTH) return text;
  return text.slice(0, MAX_TEXT_LENGTH) + "...";
}

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const truncated = texts.map(truncateText);
  const response = await ollama.embed({
    model: EMBEDDING_MODEL,
    input: truncated,
  });
  return response.embeddings;
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const response = await ollama.embed({
    model: EMBEDDING_MODEL,
    input: truncateText(text),
  });
  return response.embeddings[0];
}
