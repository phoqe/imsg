import { spawn } from "child_process";
import { mkdir } from "fs/promises";
import { resolve } from "path";

export async function runExporter(outputPath: string): Promise<void> {
  const absolutePath = resolve(outputPath);
  await mkdir(absolutePath, { recursive: true });

  return new Promise((resolve, reject) => {
    const args = ["-f", "txt", "-o", absolutePath];

    console.log(`Running: imessage-exporter ${args.join(" ")}`);

    const proc = spawn("imessage-exporter", args, {
      stdio: "inherit",
    });

    proc.on("error", (err) => {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        reject(
          new Error(
            "imessage-exporter not found. Install it with: brew install imessage-exporter"
          )
        );
      } else {
        reject(err);
      }
    });

    proc.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`imessage-exporter exited with code ${code}`));
      }
    });
  });
}
