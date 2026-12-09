import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";

async function main() {
  mkdirSync(path.resolve("artifacts"), { recursive: true });
  if (!existsSync(path.resolve("video/film/timing.json"))) {
    throw new Error("Run video/film/narration.ts first");
  }
  const serveUrl = await bundle({
    entryPoint: path.resolve("video/film/index.ts"),
    publicDir: path.resolve("video/public"),
  });
  const composition = await selectComposition({ serveUrl, id: "MarginFilm" });
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    audioCodec: "aac",
    outputLocation: path.resolve("artifacts/margin-film.mp4"),
    concurrency: 4,
    onProgress: ({ progress }) => {
      if (Math.round(progress * 100) % 20 === 0) {
        process.stdout.write(`\rRendering ${(progress * 100).toFixed(0)}%`);
      }
    },
  });
  process.stdout.write("\n");
  const thumbnail = await selectComposition({ serveUrl, id: "MarginFilmThumbnail" });
  await renderStill({
    composition: thumbnail,
    serveUrl,
    output: path.resolve("artifacts/margin-film-thumbnail.png"),
  });
  console.log("Rendered artifacts/margin-film.mp4 and artifacts/margin-film-thumbnail.png");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
