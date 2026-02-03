import React, { useState, useEffect } from "react";
import { Box, Text, useInput, useApp } from "ink";
import TextInput from "ink-text-input";
import Spinner from "ink-spinner";
import {
  initDatabase,
  searchMessages,
  hasMessages,
  getAllConversationNames,
} from "../lib/vectordb.js";
import { generateEmbedding } from "../lib/embeddings.js";
import { streamChat, buildPrompt, type Provider } from "../lib/llm.js";
import type { Connection } from "@lancedb/lancedb";

interface ChatUIProps {
  dbPath: string;
  model: string;
  provider: Provider;
}

interface Message {
  role: "user" | "assistant";
  content: string;
}

export function ChatUI({ dbPath, model, provider }: ChatUIProps) {
  const { exit } = useApp();
  const [db, setDb] = useState<Connection | null>(null);
  const [conversationNames, setConversationNames] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [streamedResponse, setStreamedResponse] = useState("");

  useEffect(() => {
    async function init() {
      try {
        const database = await initDatabase(dbPath);
        const hasMsgs = await hasMessages(database);
        if (!hasMsgs) {
          setError(
            "No messages found. Run 'imsg export' and 'imsg ingest' first."
          );
          return;
        }
        setDb(database);
        const names = await getAllConversationNames(database);
        setConversationNames(names);
      } catch (err) {
        setError(
          `Failed to open database: ${
            err instanceof Error ? err.message : "Unknown error"
          }`
        );
      }
    }
    init();
  }, [dbPath]);

  useInput((input, key) => {
    if (key.ctrl && input === "c") {
      exit();
    }
  });

  function extractNameFromQuery(query: string): string | undefined {
    const lowerQuery = query.toLowerCase();
    for (const name of conversationNames) {
      if (lowerQuery.includes(name.toLowerCase())) {
        return name;
      }
    }
    return undefined;
  }

  async function handleSubmit(query: string) {
    if (!query.trim() || !db || isLoading) return;

    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: query }]);
    setIsLoading(true);
    setStreamedResponse("");

    try {
      const nameFilter = extractNameFromQuery(query);
      const queryEmbedding = await generateEmbedding(query);

      let results = await searchMessages(db, queryEmbedding, 5, nameFilter);

      if (results.length === 0 && nameFilter) {
        results = await searchMessages(db, queryEmbedding, 5);
      }

      const context = results.map((r) => `[${r.conversation}]\n${r.text}`);
      const promptMessages = buildPrompt(query, context);

      let fullResponse = "";
      for await (const chunk of streamChat(model, promptMessages, provider)) {
        fullResponse += chunk;
        setStreamedResponse(fullResponse);
      }

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: fullResponse },
      ]);
      setStreamedResponse("");
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Error: ${
            err instanceof Error ? err.message : "Unknown error"
          }`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  if (error) {
    return (
      <Box flexDirection="column" padding={1}>
        <Text color="red">{error}</Text>
      </Box>
    );
  }

  if (!db) {
    return (
      <Box padding={1}>
        <Text>
          <Spinner type="dots" /> Loading database...
        </Text>
      </Box>
    );
  }

  return (
    <Box flexDirection="column" padding={1}>
      <Box marginBottom={1}>
        <Text bold color="cyan">
          imsg - Chat with your iMessages
        </Text>
        <Text dimColor> (Ctrl+C to exit)</Text>
      </Box>

      <Box flexDirection="column" marginBottom={1}>
        {messages.map((msg, i) => (
          <Box key={i} marginBottom={1}>
            <Text>
              <Text bold color={msg.role === "user" ? "green" : "blue"}>
                {msg.role === "user" ? "You" : "AI"}:{" "}
              </Text>
              <Text>{msg.content}</Text>
            </Text>
          </Box>
        ))}

        {isLoading && streamedResponse && (
          <Box marginBottom={1}>
            <Text>
              <Text bold color="blue">
                AI:{" "}
              </Text>
              <Text>{streamedResponse}</Text>
              <Text dimColor>▊</Text>
            </Text>
          </Box>
        )}

        {isLoading && !streamedResponse && (
          <Box marginBottom={1}>
            <Text>
              <Spinner type="dots" /> Searching messages and thinking...
            </Text>
          </Box>
        )}
      </Box>

      <Box>
        <Text bold color="green">
          {"❯ "}
        </Text>
        <TextInput
          value={input}
          onChange={setInput}
          onSubmit={handleSubmit}
          placeholder="Ask about your messages..."
        />
      </Box>
    </Box>
  );
}
