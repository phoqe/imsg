import { readdir, readFile } from "fs/promises";
import { join, basename } from "path";
import { fetchMacOSContacts, resolveContactName, type ContactMap } from "./contacts.js";

export interface MessageChunk {
  id: string;
  conversation: string;
  text: string;
  timestamp?: string;
  participants: string[];
}

interface ParsedMessage {
  sender: string;
  timestamp: string;
  content: string;
}

export interface ParseResult {
  chunks: MessageChunk[];
  conversationMapping: Record<string, string>;
}

export async function parseExportDirectory(
  dirPath: string
): Promise<ParseResult> {
  console.log("Fetching contacts from macOS...");
  const contactMap = fetchMacOSContacts();
  console.log(`Found ${Object.keys(contactMap).length} contacts with phone numbers`);

  const chunks: MessageChunk[] = [];
  const conversationMapping: Record<string, string> = {};

  const entries = await readdir(dirPath, { withFileTypes: true });
  const txtFiles = entries.filter(
    (e) => e.isFile() && e.name.endsWith(".txt")
  );

  for (const file of txtFiles) {
    const filePath = join(dirPath, file.name);
    const identifier = basename(file.name, ".txt");
    const contactName = resolveContactName(identifier, contactMap);
    conversationMapping[identifier] = contactName;
    const fileChunks = await parseConversationFile(filePath, contactName, contactMap);
    chunks.push(...fileChunks);
  }

  return { chunks, conversationMapping };
}

const senderCache = new Map<string, string>();

async function parseConversationFile(
  filePath: string,
  conversationName: string,
  contactMap: ContactMap
): Promise<MessageChunk[]> {
  const content = await readFile(filePath, "utf-8");
  const messages = parseMessages(content);

  if (messages.length === 0) {
    return [];
  }

  const resolvedMessages = messages.map((m) => {
    if (m.sender === "Me") return { ...m, sender: "Me" };
    
    if (senderCache.has(m.sender)) {
      return { ...m, sender: senderCache.get(m.sender)! };
    }
    
    const resolved = resolveContactName(m.sender, contactMap);
    senderCache.set(m.sender, resolved);
    return { ...m, sender: resolved };
  });

  const participants = [...new Set(resolvedMessages.map((m) => m.sender))];
  const chunks = chunkMessages(resolvedMessages, conversationName, participants);

  const summaryChunk = createContactSummary(resolvedMessages, conversationName, participants);
  chunks.unshift(summaryChunk);

  return chunks;
}

function createContactSummary(
  messages: ParsedMessage[],
  contactName: string,
  participants: string[]
): MessageChunk {
  const firstMessage = messages[0];
  const lastMessage = messages[messages.length - 1];
  const messageCount = messages.length;
  
  const myMessages = messages.filter((m) => m.sender === "Me").length;
  const theirMessages = messageCount - myMessages;

  const text = `Contact Profile: ${contactName}
This is a summary of my conversation history with ${contactName}.
${contactName} is a contact I communicate with via iMessage.
First message: ${firstMessage?.timestamp || "unknown"}
Last message: ${lastMessage?.timestamp || "unknown"}
Total messages: ${messageCount}
Messages from me: ${myMessages}
Messages from ${contactName}: ${theirMessages}
Participants in this conversation: ${participants.join(", ")}`;

  return {
    id: `${contactName}-summary`,
    conversation: contactName,
    text,
    timestamp: lastMessage?.timestamp,
    participants,
  };
}

function parseMessages(content: string): ParsedMessage[] {
  const messages: ParsedMessage[] = [];
  const lines = content.split("\n");

  const timestampPattern = /^([A-Z][a-z]{2} \d{1,2}, \d{4}\s+\d{1,2}:\d{2}:\d{2} [AP]M)/;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const timestampMatch = line.match(timestampPattern);

    if (timestampMatch) {
      const timestamp = timestampMatch[1];
      i++;

      if (i >= lines.length) break;
      const sender = lines[i].trim();
      i++;

      const contentLines: string[] = [];
      while (i < lines.length) {
        const nextLine = lines[i];
        if (nextLine.match(timestampPattern)) {
          break;
        }
        if (nextLine.trim() === "" && contentLines.length > 0) {
          i++;
          continue;
        }
        if (nextLine.startsWith("Tapbacks:")) {
          while (i < lines.length && !lines[i].match(timestampPattern)) {
            i++;
          }
          break;
        }
        if (nextLine.trim()) {
          contentLines.push(nextLine.trim());
        }
        i++;
      }

      const messageContent = contentLines.join(" ").trim();
      if (messageContent && sender) {
        messages.push({
          timestamp,
          sender,
          content: messageContent,
        });
      }
    } else {
      i++;
    }
  }

  return messages;
}

function chunkMessages(
  messages: ParsedMessage[],
  conversation: string,
  participants: string[]
): MessageChunk[] {
  const chunks: MessageChunk[] = [];
  const chunkSize = 10;

  for (let i = 0; i < messages.length; i += chunkSize) {
    const batch = messages.slice(i, i + chunkSize);
    const firstTimestamp = batch[0]?.timestamp;
    const lastTimestamp = batch[batch.length - 1]?.timestamp;
    
    const messagesText = batch
      .map((m) => `${m.sender}: ${m.content}`)
      .join("\n");
    
    const text = `Conversation with ${conversation}\nDate: ${firstTimestamp}\n\n${messagesText}`;

    chunks.push({
      id: `${conversation}-${i}`,
      conversation,
      text,
      timestamp: lastTimestamp,
      participants,
    });
  }

  return chunks;
}
