#!/usr/bin/env node
import "dotenv/config";
import { Command } from "commander";
import { exportCommand } from "./commands/export.js";
import { ingestCommand } from "./commands/ingest.js";
import { chatCommand } from "./commands/chat.js";

const program = new Command();

program
  .name("imsg")
  .description("Chat with your iMessages using a local LLM")
  .version("1.0.0");

program
  .command("export")
  .description("Export iMessages from your Mac using imessage-exporter")
  .option("-o, --output <path>", "Output directory", "./data/export")
  .action(exportCommand);

program
  .command("ingest")
  .description("Parse exported messages and store in vector database")
  .option(
    "-i, --input <path>",
    "Input directory with exported messages",
    "./data/export"
  )
  .option("-d, --db <path>", "Vector database path", "./data/vectors")
  .action(ingestCommand);

program
  .command("chat")
  .description("Interactive chat with your messages using an LLM")
  .option("-d, --db <path>", "Vector database path", "./data/vectors")
  .option("-m, --model <name>", "Model to use", "llama3.2")
  .option(
    "-p, --provider <name>",
    "LLM provider: ollama or anthropic",
    "ollama"
  )
  .action(chatCommand);

program.parse();
