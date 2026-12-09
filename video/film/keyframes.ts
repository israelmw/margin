import { config } from "dotenv";
config({ path: ".env.local" });

import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";

const OUT = path.resolve("video/public/film");
mkdirSync(OUT, { recursive: true });

const CHARACTER = `Rodri, a man in his late 30s with short dark curly hair, light stubble, warm brown eyes, wearing a faded indigo work apron over a cream henley shirt with rolled sleeves. He runs a small clothing workshop. Natural skin texture, no beauty retouching.`;

const LOOK = `Cinematic live-action film still, photorealistic, 35mm film grain, warm motivated window light, muted warm color grade with deep soft shadows, shallow but believable depth of field, natural skin and fabric texture, quiet intimate framing, no text, no logos, no watermark, no readable writing.`;

const SHOTS = [
  {
    id: "01-workshop",
    prompt: `${CHARACTER} ${LOOK} Wide shot of Rodri cutting fabric at a large wooden worktable in his small clothing workshop in the early morning. Rolls of fabric, scissors and thread on the table. He works with quiet pride. Slow, still composition with room for camera movement.`,
  },
  {
    id: "02-notebook",
    prompt: `${CHARACTER} ${LOOK} Close-up over Rodri's shoulder: his hands resting beside a simple blank notebook and a finished shirt on the wooden table. A pencil lies across the notebook. Soft morning light. The page has no readable writing.`,
  },
  {
    id: "03-packing",
    prompt: `${CHARACTER} ${LOOK} Medium close-up of Rodri carefully folding a shirt and placing it into a kraft shipping box. Packaging paper, tape and blank shipping labels nearby. Warm afternoon light. He gives the box a satisfied pat.`,
  },
  {
    id: "04-hidden-costs",
    prompt: `${CHARACTER} ${LOOK} A still life on the workshop table: an open returned parcel with a shirt inside, crumpled shipping labels, a card payment terminal and a roll of packaging tape. Rodri is softly out of focus in the background, looking at the parcel. Late afternoon light turning cooler.`,
  },
  {
    id: "05-night",
    prompt: `${CHARACTER} ${LOOK} Night interior. Rodri sits alone at a small kitchen table beside the workshop, calculator and a closed laptop in front of him, rubbing his forehead. A warm lamp lights his face while the workshop behind him falls into cool darkness. Quiet worry, not despair.`,
  },
  {
    id: "06-clarity",
    prompt: `${CHARACTER} ${LOOK} Close-up of Rodri at the same table, now looking at an open laptop with a calm, focused expression. The screen faces away from camera and emits a soft neutral glow. His posture is upright. Warm lamp light, night outside.`,
  },
  {
    id: "07-approval",
    prompt: `${CHARACTER} ${LOOK} Close-up of Rodri's hand resting on a laptop trackpad, about to click. His other hand relaxes beside a blank notebook. Shallow depth of field, warm lamp light, the laptop screen turned away from camera.`,
  },
  {
    id: "08-morning",
    prompt: `${CHARACTER} ${LOOK} Wide shot the next morning. Rodri hangs a finished shirt on a rail in his workshop, calm and unhurried. Sunlight enters through the same window. He exhales with quiet relief. The room feels ordered and peaceful.`,
  },
];

async function main() {
  const key = process.env.AI_GATEWAY_TTS_API_KEY ?? process.env.AI_GATEWAY_API_KEY;
  if (!key) throw new Error("AI_GATEWAY_TTS_API_KEY is required");
  process.env.AI_GATEWAY_API_KEY = key;
  const { generateImage } = await import("ai");

  const referencePath = path.join(OUT, "rodri-reference.png");
  let reference: Buffer;
  if (existsSync(referencePath)) {
    reference = readFileSync(referencePath);
    console.log("using existing character reference");
  } else {
    const result = await generateImage({
      model: "bfl/flux-3.1-image",
      prompt: `${CHARACTER} ${LOOK} Chest-up portrait of Rodri in his workshop, looking slightly past camera, soft window light from the left. Neutral expression with a hint of pride.`,
      aspectRatio: "16:9",
    });
    reference = Buffer.from(result.images[0].uint8Array);
    writeFileSync(referencePath, reference);
    console.log("generated character reference");
  }

  for (const shot of SHOTS) {
    const file = path.join(OUT, `${shot.id}.png`);
    if (existsSync(file)) {
      console.log(`skip ${shot.id}`);
      continue;
    }
    const result = await generateImage({
      model: "bfl/flux-kontext-pro",
      prompt: {
        text: shot.prompt,
        images: [reference],
      },
      aspectRatio: "16:9",
    });
    writeFileSync(file, Buffer.from(result.images[0].uint8Array));
    console.log(`generated ${shot.id}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
