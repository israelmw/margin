import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont as loadGeist } from "@remotion/google-fonts/Geist";
import { loadFont as loadGeistMono } from "@remotion/google-fonts/GeistMono";
import timing from "./timing.json";

const geist = loadGeist();
const geistMono = loadGeistMono();

const C = {
  ink: "#0b0c0a",
  text: "#f0f1ec",
  muted: "#a4aa9b",
  faint: "#737a6b",
  lime: "#b7f36b",
  line: "rgba(255,255,255,0.14)",
};
const font = geist.fontFamily;
const mono = geistMono.fontFamily;

type Scene = (typeof timing.scenes)[number];

function Caption({ text }: { text: string }) {
  return (
    <div
      style={{
        height: 112,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "0 170px",
        background: C.ink,
      }}
    >
      <p
        style={{
          margin: 0,
          maxWidth: 1500,
          textAlign: "center",
          fontFamily: font,
          fontSize: 32,
          lineHeight: 1.4,
          color: C.text,
        }}
      >
        {text}
      </p>
    </div>
  );
}

const ANIMATED = new Set([
  "01-workshop",
  "02-notebook",
  "03-packing",
  "04-hidden-costs",
  "05-night",
  "06-clarity",
]);

function FilmClip({ clip, volume = 0.16 }: { clip: string; volume?: number }) {
  return (
    <OffthreadVideo
      src={staticFile(`film/${clip}.mp4`)}
      volume={volume}
      style={{ width: "100%", height: "100%", objectFit: "cover" }}
    />
  );
}

function StillClip({ clip, focusRight = false }: { clip: string; focusRight?: boolean }) {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 240], [1, 1.07], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <Img
      src={staticFile(`film/${clip}.png`)}
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        transform: `scale(${(focusRight ? 1.35 : 1) * scale})`,
        objectPosition: focusRight ? "80% 50%" : "50% 50%",
      }}
    />
  );
}

function FilmScene({ scene, children }: { scene: Scene; children: React.ReactNode }) {
  return (
    <AbsoluteFill style={{ background: C.ink, flexDirection: "column" }}>
      <div style={{ flex: 1, minHeight: 0, position: "relative", overflow: "hidden" }}>
        {children}
        {scene.id === "workshop" ? (
          <div
            style={{
              position: "absolute",
              top: 34,
              left: 42,
              fontFamily: font,
              fontSize: 18,
              color: "rgba(255,255,255,0.72)",
              textShadow: "0 2px 10px rgba(0,0,0,0.8)",
            }}
          >
            A fictional story.
          </div>
        ) : null}
      </div>
      <Caption text={scene.text} />
    </AbsoluteFill>
  );
}

function HiddenCostGraphic() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 200 } });
  const rows = [
    ["Invoice cost", "$18.00"],
    ["Packaging + shipping", "$10.00"],
    ["Payment fees + returns", "$7.00"],
    ["Attributed advertising", "$10.00"],
  ];
  return (
    <AbsoluteFill
      style={{
        background: C.ink,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 130px",
        opacity: enter,
        transform: `translateY(${(1 - enter) * 12}px)`,
      }}
    >
      <div style={{ width: 820 }}>
        <p style={{ margin: 0, fontFamily: font, fontSize: 25, color: C.muted }}>
          What the invoice missed
        </p>
        <div style={{ marginTop: 30, display: "flex", flexDirection: "column", gap: 18 }}>
          {rows.map(([label, value], index) => (
            <div
              key={label}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                paddingBottom: 14,
                borderBottom: `1px solid ${C.line}`,
                fontFamily: font,
                fontSize: 27,
                color: index === 0 ? C.text : C.muted,
              }}
            >
              <span>{label}</span>
              <span style={{ fontFamily: mono, color: C.text }}>{value}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ textAlign: "right" }}>
        <p style={{ margin: 0, fontFamily: font, fontSize: 25, color: C.muted }}>
          Contribution per shirt
        </p>
        <div
          style={{
            fontFamily: mono,
            fontSize: 118,
            fontWeight: 600,
            letterSpacing: -5,
            color: C.lime,
            lineHeight: 1.1,
          }}
        >
          $15.00
        </div>
        <p style={{ margin: "12px 0 0", fontFamily: font, fontSize: 30, color: C.text }}>
          25% contribution margin
        </p>
        <p style={{ margin: "10px 0 0", fontFamily: font, fontSize: 21, color: C.faint }}>
          Not the $42 he expected.
        </p>
      </div>
    </AbsoluteFill>
  );
}

function PriceGraphic() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill
      style={{
        background: C.ink,
        alignItems: "center",
        justifyContent: "center",
        opacity: enter,
        transform: `scale(${0.97 + enter * 0.03})`,
      }}
    >
      <p style={{ margin: 0, fontFamily: font, fontSize: 27, color: C.muted }}>
        The exact fix
      </p>
      <div
        style={{
          marginTop: 28,
          display: "flex",
          alignItems: "baseline",
          gap: 30,
          fontFamily: mono,
          fontSize: 92,
          letterSpacing: -3,
        }}
      >
        <span style={{ color: C.muted, textDecoration: "line-through" }}>$60.00</span>
        <span style={{ color: C.faint }}>→</span>
        <span style={{ color: C.lime }}>$64.50</span>
      </div>
      <p style={{ margin: "24px 0 0", fontFamily: font, fontSize: 32, color: C.text }}>
        Target 30% contribution margin
      </p>
      <p style={{ margin: "12px 0 0", fontFamily: font, fontSize: 21, color: C.faint }}>
        A recommendation, not a promise of demand.
      </p>
    </AbsoluteFill>
  );
}

function EndCard({ scene }: { scene: Scene }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill style={{ background: C.ink, flexDirection: "column" }}>
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          opacity: enter,
          transform: `translateY(${(1 - enter) * 12}px)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: C.lime }} />
          <span
            style={{
              fontFamily: font,
              fontSize: 96,
              fontWeight: 600,
              letterSpacing: -3.5,
              color: C.text,
            }}
          >
            margin.
          </span>
        </div>
        <p style={{ margin: "22px 0 0", fontFamily: font, fontSize: 32, color: C.text }}>
          The autonomous profit engineer.
        </p>
        <p style={{ margin: "12px 0 0", fontFamily: font, fontSize: 24, color: C.muted }}>
          Know what every product really costs. Protect every dollar of profit.
        </p>
        <div
          style={{
            marginTop: 36,
            display: "flex",
            gap: 28,
            fontFamily: mono,
            fontSize: 23,
            color: C.lime,
          }}
        >
          <span>margin.patmos.io</span>
          <span style={{ color: C.faint }}>·</span>
          <span>github.com/israelmw/margin</span>
        </div>
        <p style={{ margin: "30px 0 0", fontFamily: font, fontSize: 18, color: C.faint }}>
          A fictional story. Real financial logic.
        </p>
      </div>
    </AbsoluteFill>
  );
}

function SceneSwitch({ scene }: { scene: Scene }) {
  const frame = useCurrentFrame();
  if (scene.id === "end") return <EndCard scene={scene} />;
  if (scene.id === "clarity") {
    const cut = Math.floor(scene.durationInFrames * 0.42);
    return (
      <FilmScene scene={scene}>
        {frame < cut ? <FilmClip clip="06-clarity" /> : <HiddenCostGraphic />}
      </FilmScene>
    );
  }
  if (scene.id === "approval") {
    const cut = Math.floor(scene.durationInFrames * 0.36);
    return (
      <FilmScene scene={scene}>
        {frame < cut ? <StillClip clip="07-approval" focusRight /> : <PriceGraphic />}
      </FilmScene>
    );
  }
  if (!scene.clip) return null;
  return (
    <FilmScene scene={scene}>
      {ANIMATED.has(scene.clip) ? <FilmClip clip={scene.clip} /> : <StillClip clip={scene.clip} />}
    </FilmScene>
  );
}

export function MarginFilm() {
  let cursor = 0;
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      {timing.scenes.map((scene) => {
        const from = cursor;
        cursor += scene.durationInFrames;
        return (
          <Sequence key={scene.id} from={from} durationInFrames={scene.durationInFrames}>
            <SceneSwitch scene={scene} />
            <Audio src={staticFile(scene.audio)} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}

export function FilmThumbnail() {
  return (
    <AbsoluteFill style={{ background: C.ink, fontFamily: font }}>
      <Img
        src={staticFile("film/01-workshop.png")}
        style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.62 }}
      />
      <AbsoluteFill
        style={{
          justifyContent: "flex-end",
          padding: 58,
          background: "rgba(11,12,10,0.68)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 28, height: 28, borderRadius: 7, background: C.lime }} />
          <span style={{ fontSize: 34, fontWeight: 600, color: C.text }}>margin.</span>
        </div>
        <div
          style={{
            marginTop: 18,
            fontSize: 64,
            fontWeight: 600,
            lineHeight: 1.05,
            letterSpacing: -2,
            color: C.text,
          }}
        >
          What the invoice
          <br />
          doesn&apos;t say.
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
