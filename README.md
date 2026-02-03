# imsg

Chat with your iMessages using a local LLM.

This CLI tool exports your iMessage history, stores it in a vector database, and lets you query it using natural language through a local LLM.

## Prerequisites

### 1. imessage-exporter

```bash
brew install imessage-exporter
```

### 2. Ollama

```bash
brew install ollama
```

Start the Ollama service (keep it running in a separate terminal or launch the app):

```bash
ollama serve
```

Then pull the required models:

```bash
ollama pull llama3.2
ollama pull nomic-embed-text
```

### 3. Full Disk Access

Grant Terminal (or your terminal app) Full Disk Access:

**System Settings → Privacy & Security → Full Disk Access → Enable for Terminal**

This is required to read the iMessage database.

## Installation

```bash
npm install
npm run build
```

## Usage

### Step 1: Export Messages

```bash
npm run dev -- export
```

This uses `imessage-exporter` to export all your iMessages to `./data/export/` as text files.

Options:
- `-o, --output <path>` - Custom output directory (default: `./data/export`)

### Step 2: Ingest into Vector Database

```bash
npm run dev -- ingest
```

This parses the exported messages, generates embeddings using Ollama, and stores them in LanceDB.

Options:
- `-i, --input <path>` - Input directory (default: `./data/export`)
- `-d, --db <path>` - Database path (default: `./data/vectors`)

### Step 3: Chat

```bash
npm run dev -- chat
```

Opens an interactive terminal UI where you can ask questions about your messages.

Options:
- `-d, --db <path>` - Database path (default: `./data/vectors`)
- `-m, --model <name>` - Ollama model (default: `llama3.2`)

## Example Queries

- "What did John say about the concert?"
- "Find messages where someone mentioned a restaurant"
- "What plans did I make with Sarah last month?"
- "Show me conversations about travel"

## Tech Stack

- **Runtime**: Node.js + TypeScript
- **iMessage Export**: [imessage-exporter](https://github.com/ReagentX/imessage-exporter)
- **Vector Database**: LanceDB
- **Embeddings**: Ollama (nomic-embed-text)
- **LLM**: Ollama (llama3.2)
- **Terminal UI**: Ink

## Privacy

All data stays on your machine. Messages are stored locally in `./data/` and queries are processed by your local Ollama instance.
