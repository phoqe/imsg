import { runExporter } from "../lib/exporter.js";

interface ExportOptions {
  output: string;
}

export async function exportCommand(options: ExportOptions): Promise<void> {
  console.log("Exporting iMessages...");
  console.log(`Output directory: ${options.output}`);

  try {
    await runExporter(options.output);
    console.log("Export complete!");
  } catch (error) {
    if (error instanceof Error) {
      console.error(`Export failed: ${error.message}`);
    }
    process.exit(1);
  }
}
