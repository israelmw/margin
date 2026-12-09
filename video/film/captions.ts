import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const timing = JSON.parse(
  readFileSync(path.resolve("video/film/timing-light.json"), "utf8"),
) as { fps: number; scenes: { id: string; durationInFrames: number }[] };

const TEXT: Record<string, string> = {
  knowledge: "Rodri knows what his shirts cost. Fabric. Buttons. Thread. He has every invoice.",
  math: "He sells them for sixty dollars. On paper, he keeps forty-two.",
  hidden: "But the invoice does not pay the shipping. Or the packaging. Or the returns. Or the fees.",
  night: "At the end of the month, the money does not add up. And he cannot see where it went.",
  clarity:
    "Margin reads every invoice, every order, every return. It finds the costs that never made it into the price.",
  fix: "It shows the exact fix. Rodri approves. Margin updates the systems and checks the result.",
  relief: "Now he knows what his work is really worth. And his prices finally protect it.",
  end: "Margin. The autonomous profit engineer. Know what every product really costs.",
};

function timestamp(seconds: number) {
  const ms = Math.round(seconds * 1000);
  const h = String(Math.floor(ms / 3600000)).padStart(2, "0");
  const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, "0");
  const s = String(Math.floor((ms % 60000) / 1000)).padStart(2, "0");
  const milli = String(ms % 1000).padStart(3, "0");
  return `${h}:${m}:${s},${milli}`;
}

let elapsed = 0;
const srt = timing.scenes
  .map((scene, index) => {
    const start = elapsed;
    elapsed += scene.durationInFrames / timing.fps;
    return `${index + 1}\n${timestamp(start)} --> ${timestamp(elapsed)}\n${TEXT[scene.id] ?? ""}\n`;
  })
  .join("\n");

writeFileSync(path.resolve("artifacts/margin-demo.srt"), srt);
writeFileSync(
  path.resolve("artifacts/margin-narration.md"),
  `# Margin — narration\n\nVoice: ElevenLabs v4 (Rachel) via Vercel AI Gateway.\n\n${timing.scenes
    .map((scene, index) => `## Scene ${index + 1} — ${scene.id}\n\n${TEXT[scene.id] ?? ""}`)
    .join("\n\n")}\n`,
);
console.log("captions + narration written");
