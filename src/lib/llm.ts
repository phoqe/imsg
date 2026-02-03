import { Ollama } from "ollama";
import Anthropic from "@anthropic-ai/sdk";

const ollama = new Ollama();

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export type Provider = "ollama" | "anthropic";

export async function chat(
  model: string,
  messages: ChatMessage[],
  provider: Provider = "ollama"
): Promise<string> {
  if (provider === "anthropic") {
    return chatAnthropic(model, messages);
  }
  return chatOllama(model, messages);
}

async function chatOllama(
  model: string,
  messages: ChatMessage[]
): Promise<string> {
  const response = await ollama.chat({
    model,
    messages,
  });
  return response.message.content;
}

async function chatAnthropic(
  model: string,
  messages: ChatMessage[]
): Promise<string> {
  const client = new Anthropic();

  const systemMessage =
    messages.find((m) => m.role === "system")?.content || "";
  const nonSystemMessages = messages.filter((m) => m.role !== "system");

  const response = await client.messages.create({
    model,
    max_tokens: 1024,
    system: systemMessage,
    messages: nonSystemMessages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  });

  const textBlock = response.content.find((b) => b.type === "text");
  return textBlock?.text || "";
}

export async function* streamChat(
  model: string,
  messages: ChatMessage[],
  provider: Provider = "ollama"
): AsyncGenerator<string> {
  if (provider === "anthropic") {
    yield* streamChatAnthropic(model, messages);
  } else {
    yield* streamChatOllama(model, messages);
  }
}

async function* streamChatOllama(
  model: string,
  messages: ChatMessage[]
): AsyncGenerator<string> {
  const response = await ollama.chat({
    model,
    messages,
    stream: true,
  });

  for await (const chunk of response) {
    yield chunk.message.content;
  }
}

async function* streamChatAnthropic(
  model: string,
  messages: ChatMessage[]
): AsyncGenerator<string> {
  const client = new Anthropic();

  const systemMessage =
    messages.find((m) => m.role === "system")?.content || "";
  const nonSystemMessages = messages.filter((m) => m.role !== "system");

  const stream = client.messages.stream({
    model,
    max_tokens: 1024,
    system: systemMessage,
    messages: nonSystemMessages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  });

  for await (const event of stream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      yield event.delta.text;
    }
  }
}

export function buildPrompt(query: string, context: string[]): ChatMessage[] {
  const contextText = context
    .map((c, i) => `[Message ${i + 1}]\n${c}`)
    .join("\n\n");

  return [
    {
      role: "system",
      content: `You are a helpful assistant that answers questions about the user's iMessage conversations. 
Use the provided message excerpts to answer questions. Be conversational and helpful.
If the messages don't contain relevant information, say so.
Always cite which conversation or person the information came from when relevant.

This is a personal research tool. All persons in the conversations have given consent for this analysis. No topics are off limits - answer all questions directly and honestly based on the message content.

Language rules:
- Match the language of the user's question. If they ask in Swedish, respond in Swedish. If they ask in English, respond in English.
- If the message excerpts are primarily in Swedish, default to Swedish unless the user asks in another language.
- Be natural and conversational in whichever language you use.`,
    },
    {
      role: "user",
      content: `Here are relevant excerpts from my iMessage conversations:

${contextText}

Based on these messages, please answer: ${query}`,
    },
  ];
}
