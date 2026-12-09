import { config } from "dotenv";
config({ path: ".env.local" });

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const DIR = path.resolve("video/public/film");
mkdirSync(DIR, { recursive: true });

const MOTION = [
  {
    id: "01-workshop",
    text: "Rodri cuts the fabric with slow, precise hand movements. The fabric shifts naturally under his hands. Dust drifts through the morning window light. The camera makes a very slow dolly-in. Preserve his face, wardrobe, hands and the room exactly. Photorealistic, restrained motion.",
  },
  {
    id: "02-notebook",
    text: "Rodri's hand picks up the pencil, hesitates, then sets it down beside the blank notebook. The shirt fabric moves slightly. Slow lateral camera slide across the table. Preserve identity, props and lighting. No writing appears.",
  },
  {
    id: "03-packing",
    text: "Rodri folds the shirt with natural hand movements, places it into the kraft box and gives the box one satisfied pat. The camera holds a steady medium close-up. Preserve face, hands, fabric and warm afternoon light.",
  },
  {
    id: "04-hidden-costs",
    text: "The camera slowly pushes toward the opened return parcel. In the background Rodri looks at it and his expression tightens slightly. The packaging paper moves faintly. Preserve the room and objects. Quiet, realistic motion.",
  },
  {
    id: "05-night",
    text: "Rodri rubs his forehead, exhales and looks down at the calculator. His shoulders settle. The warm lamp light stays stable. Very slow push-in. Preserve his face, hands, wardrobe and the night interior.",
  },
  {
    id: "06-clarity",
    text: "Rodri studies the laptop, his expression becoming calm and focused. He gives one small nod. The screen glow remains soft and stable. The camera drifts slowly sideways. Preserve identity, hands and lighting.",
  },
  {
    id: "07-approval",
    text: "Rodri's finger makes one deliberate click on the trackpad, then his hand relaxes beside the notebook. The camera holds still. Preserve hand anatomy, props and lighting. No text appears on the notebook.",
  },
  {
    id: "08-morning",
    text: "Rodri hangs the shirt, smooths the fabric once and steps back with a quiet, relieved breath. The camera slowly pulls back. Morning light and fabric move naturally. Preserve identity, wardrobe and the room.",
  },
];

async function main() {
  const key = process.env.AI_GATEWAY_FILM_API_KEY ?? process.env.AI_GATEWAY_TTS_API_KEY ?? process.env.AI_GATEWAY_API_KEY;
  if (!key) throw new Error("AI_GATEWAY_TTS_API_KEY is required");
  process.env.AI_GATEWAY_API_KEY = key;
  const { experimental_generateVideo } = await import("ai");

  for (const shot of MOTION) {
    const output = path.join(DIR, `${shot.id}.mp4`);
    if (existsSync(output)) {
      console.log(`skip ${shot.id}`);
      continue;
    }
    const image = readFileSync(path.join(DIR, `${shot.id}.png`));
    console.log(`animating ${shot.id}...`);
    const result = await experimental_generateVideo({
      model: "google/veo-3.1-generate-001",
      prompt: { image, text: shot.text },
      aspectRatio: "16:9",
      resolution: "1920x1080",
      duration: 8,
    });
    writeFileSync(output, result.videos[0].uint8Array);
    console.log(`saved ${shot.id}.mp4 (${result.videos[0].uint8Array.length} bytes)`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
