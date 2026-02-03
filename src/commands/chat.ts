import { render } from "ink";
import React from "react";
import { ChatUI } from "../ui/Chat.js";
import type { Provider } from "../lib/llm.js";

interface ChatOptions {
  db: string;
  model: string;
  provider: string;
}

export async function chatCommand(options: ChatOptions): Promise<void> {
  const provider = options.provider as Provider;
  const model =
    provider === "anthropic" && options.model === "llama3.2"
      ? "claude-sonnet-4-20250514"
      : options.model;

  render(
    React.createElement(ChatUI, {
      dbPath: options.db,
      model,
      provider,
    })
  );
}
