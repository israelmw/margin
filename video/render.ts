import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";

async function main() {
  mkdirSync(path.resolve("artifacts"), { recursive: true });
  if (!existsSync(path.resolve("video/timing.json"))) {
    execFileSync("npx", ["tsx", "video/narration.ts"], { stdio: "inherit" });
  }

  const serveUrl = await bundle({
    entryPoint: path.resolve("video/index.ts"),
    publicDir: path.resolve("video/public"),
  });

  const composition = await selectComposition({
    serveUrl,
    id: "MarginDemo",
  });

  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    audioCodec: "aac",
    outputLocation: path.resolve("artifacts/margin-demo.mp4"),
    concurrency: 4,
    onProgress: ({ progress }) => {
      if (Math.round(progress * 100) % 10 === 0) {
        process.stdout.write(`\rRendering ${(progress * 100).toFixed(0)}%`);
      }
    },
  });
  process.stdout.write("\n");

  const thumbnail = await selectComposition({ serveUrl, id: "MarginThumbnail" });
  await renderStill({
    composition: thumbnail,
    serveUrl,
    output: path.resolve("artifacts/margin-thumbnail.png"),
  });

  console.log("Rendered artifacts/margin-demo.mp4 and artifacts/margin-thumbnail.png");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
