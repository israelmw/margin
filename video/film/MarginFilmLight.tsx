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
import timing from "./timing-light.json";

const geist = loadGeist();
const geistMono = loadGeistMono();

const C = {
  ink: "#08090a",
  text: "#f2f2f2",
  muted: "#a1a1a1",
  faint: "#6f6f6f",
  line: "rgba(255,255,255,0.12)",
  accent: "#c9f26b",
};
const font = geist.fontFamily;
const mono = geistMono.fontFamily;

type Scene = (typeof timing.scenes)[number];

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

function fade(frame: number, start: number, length = 10) {
  return interpolate(frame, [start, start + length], [0, 1], clamp);
}

function rise(frame: number, start: number, distance = 14) {
  const progress = fade(frame, start, 14);
  return { opacity: progress, transform: `translateY(${(1 - progress) * distance}px)` };
}

function Grain() {
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        opacity: 0.05,
        backgroundImage:
          "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/></filter><rect width='160' height='160' filter='url(%23n)' opacity='0.55'/></svg>\")",
        backgroundSize: "160px 160px",
        mixBlendMode: "overlay",
      }}
    />
  );
}

function Vignette() {
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        background:
          "radial-gradient(120% 100% at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.55) 100%)",
      }}
    />
  );
}

function Dark({ children }: { children: React.ReactNode }) {
  return (
    <AbsoluteFill style={{ background: C.ink, fontFamily: font, color: C.text }}>
      {children}
      <Vignette />
      <Grain />
    </AbsoluteFill>
  );
}

function Kinetic({ label, title }: { label?: string; title: string }) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ justifyContent: "center", padding: "0 150px" }}>
      <div style={{ maxWidth: 1280, width: "100%" }}>
        {label ? (
          <p
            style={{
              ...rise(frame, 0, 8),
              margin: 0,
              fontFamily: mono,
              fontSize: 22,
              letterSpacing: "0.02em",
              color: C.faint,
            }}
          >
            {label}
          </p>
        ) : null}
        <h1
          style={{
            ...rise(frame, 6, 16),
            margin: label ? "22px 0 0" : 0,
            fontSize: 86,
            lineHeight: 1.06,
            fontWeight: 500,
            letterSpacing: "-0.035em",
            textWrap: "balance",
          }}
        >
          {title}
        </h1>
      </div>
    </AbsoluteFill>
  );
}

function Row({
  label,
  value,
  start,
  tone = "muted",
  size = 30,
}: {
  label: string;
  value: string;
  start: number;
  tone?: "muted" | "text" | "accent";
  size?: number;
}) {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        ...rise(frame, start, 10),
        display: "flex",
        justifyContent: "space-between",
        alignItems: "baseline",
        gap: 60,
        padding: "16px 0",
        borderBottom: `1px solid ${C.line}`,
      }}
    >
      <span style={{ fontSize: size, color: tone === "muted" ? C.muted : C.text }}>{label}</span>
      <span
        style={{
          fontFamily: mono,
          fontSize: size + 2,
          fontVariantNumeric: "tabular-nums",
          color: tone === "accent" ? C.accent : tone === "text" ? C.text : C.muted,
        }}
      >
        {value}
      </span>
    </div>
  );
}

function MathScene() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          width: 1040,
          opacity: enter,
          transform: `translateY(${(1 - enter) * 12}px)`,
        }}
      >
        <p style={{ margin: "0 0 10px", fontFamily: mono, fontSize: 21, color: C.faint }}>
          On paper
        </p>
        <Row label="Selling price" value="$60.00" start={4} tone="text" />
        <Row label="Fabric, buttons, thread" value="−$18.00" start={16} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 34 }}>
          <span style={{ fontSize: 34, color: C.text }}>He keeps</span>
          <span
            style={{
              fontSize: 92,
              fontWeight: 500,
              letterSpacing: "-0.03em",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            $42.00
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function HiddenScene() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 1040 }}>
        <p style={{ margin: "0 0 6px", fontFamily: mono, fontSize: 21, color: C.faint }}>
          The invoice never showed
        </p>
        <Row label="Packaging" value="$2.50" start={2} />
        <Row label="Shipping subsidy" value="$7.50" start={10} />
        <Row label="Payment fees" value="$2.00" start={18} />
        <Row label="Returns" value="$5.00" start={26} />
        <Row label="Advertising" value="$10.00" start={34} />
        <div
          style={{
            ...rise(frame, 46, 10),
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            marginTop: 30,
          }}
        >
          <span style={{ fontSize: 32, color: C.text }}>Hidden cost per sale</span>
          <span
            style={{
              fontSize: 84,
              letterSpacing: "-0.03em",
              color: C.accent,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            −$27.00
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function CinemaShot({ file, drift = 1.06 }: { file: string; drift?: number }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, durationInFrames], [1, drift], clamp);
  return (
    <AbsoluteFill>
      <OffthreadVideo
        muted
        src={staticFile(file)}
        style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${scale})` }}
      />
    </AbsoluteFill>
  );
}

function UITray({
  src,
  start,
  width = 1180,
  align = "center",
  label,
}: {
  src: string;
  start: number;
  width?: number;
  align?: "center" | "right";
  label?: string;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: frame - start, fps, config: { damping: 200 } });
  return (
    <div
      style={{
        opacity: enter,
        transform: `translateY(${(1 - enter) * 26}px) scale(${0.985 + enter * 0.015})`,
        width,
        borderRadius: 12,
        border: `1px solid ${C.line}`,
        boxShadow: "0 40px 120px rgba(0,0,0,0.65)",
        overflow: "hidden",
        marginLeft: align === "right" ? "auto" : undefined,
      }}
    >
      <Img src={staticFile(src)} style={{ width: "100%", display: "block" }} />
      {label ? (
        <div
          style={{
            padding: "10px 16px",
            borderTop: `1px solid ${C.line}`,
            background: C.ink,
            fontFamily: mono,
            fontSize: 17,
            color: C.faint,
          }}
        >
          {label}
        </div>
      ) : null}
    </div>
  );
}

function ClarityScene() {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const cut = Math.floor(durationInFrames * 0.55);
  if (frame < cut) return <CinemaShot file="film/06-clarity.mp4" drift={1.05} />;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "0 150px" }}>
      <div style={{ width: "100%" }}>
        <p style={{ margin: "0 0 26px", fontFamily: mono, fontSize: 21, color: C.faint }}>
          Actual contribution
        </p>
        <div style={{ display: "flex", alignItems: "baseline", gap: 28 }}>
          <span style={{ fontSize: 148, letterSpacing: "-0.04em", color: C.accent, fontVariantNumeric: "tabular-nums" }}>
            $15.00
          </span>
          <span style={{ fontSize: 40, color: C.muted }}>per shirt · 25%</span>
        </div>
        <div style={{ marginTop: 36 }}>
          <UITray src="design-audit/inbox.png" start={14} width={1080} />
        </div>
      </div>
    </AbsoluteFill>
  );
}

function FixScene() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", padding: "0 130px", gap: 70 }}>
      <div style={{ flex: 1 }}>
        <p style={{ ...rise(frame, 0, 8), margin: 0, fontFamily: mono, fontSize: 21, color: C.faint }}>
          The fix
        </p>
        <div style={{ ...rise(frame, 8, 14), display: "flex", alignItems: "baseline", gap: 22, marginTop: 22 }}>
          <span
            style={{
              fontSize: 58,
              color: C.faint,
              textDecoration: "line-through",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            $60.00
          </span>
          <span style={{ fontFamily: mono, fontSize: 56, color: C.faint }}>→</span>
          <span
            style={{
              fontSize: 96,
              letterSpacing: "-0.03em",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            $64.50
          </span>
        </div>
        <p style={{ ...rise(frame, 24, 10), margin: "26px 0 0", fontSize: 32, color: C.text }}>
          Target 30% contribution margin
        </p>
        <p style={{ ...rise(frame, 34, 10), margin: "12px 0 0", fontSize: 20, color: C.faint }}>
          A recommendation, not a promise of demand.
        </p>
      </div>
      <div style={{ width: 820 }}>
        <UITray
          src="design-audit/approval-live.png"
          start={10}
          width={820}
          label="Margin · live demo · exact payload"
        />
      </div>
    </AbsoluteFill>
  );
}

function ReliefScene() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <p style={{ ...rise(frame, 0, 8), margin: 0, fontFamily: mono, fontSize: 21, color: C.faint }}>
        Contribution per shirt
      </p>
      <div
        style={{
          ...rise(frame, 8, 14),
          display: "flex",
          alignItems: "baseline",
          gap: 26,
          marginTop: 20,
        }}
      >
        <span style={{ fontSize: 64, color: C.faint, fontVariantNumeric: "tabular-nums" }}>$15.00</span>
        <span style={{ fontSize: 52, color: C.faint }}>→</span>
        <span style={{ fontSize: 104, color: C.accent, fontVariantNumeric: "tabular-nums" }}>$19.35</span>
      </div>
      <p
        style={{
          ...rise(frame, 26, 10),
          margin: "30px 0 0",
          maxWidth: 1000,
          textAlign: "center",
          fontSize: 58,
          lineHeight: 1.12,
          fontWeight: 500,
          letterSpacing: "-0.03em",
          textWrap: "balance",
        }}
      >
        Every product. Real cost. Real margin.
      </p>
    </AbsoluteFill>
  );
}

function EndScene() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          opacity: enter,
          transform: `translateY(${(1 - enter) * 12}px)`,
          textAlign: "center",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 18 }}>
          <div style={{ width: 44, height: 44, borderRadius: 11, background: C.text }} />
          <span style={{ fontSize: 92, fontWeight: 500, letterSpacing: "-0.04em" }}>margin.</span>
        </div>
        <p style={{ margin: "26px 0 0", fontSize: 34, color: C.text }}>
          The autonomous profit engineer
        </p>
        <p style={{ margin: "14px 0 0", fontSize: 24, color: C.muted }}>
          Know what every product really costs. Protect every dollar of profit.
        </p>
        <div
          style={{
            marginTop: 44,
            display: "flex",
            justifyContent: "center",
            gap: 24,
            fontFamily: mono,
            fontSize: 22,
            color: C.text,
          }}
        >
          <span>margin.patmos.io</span>
          <span style={{ color: C.faint }}>·</span>
          <span>github.com/israelmw/margin</span>
        </div>
        <p style={{ margin: "30px 0 0", fontSize: 17, color: C.faint }}>
          A fictional story. Real financial logic.
        </p>
      </div>
    </AbsoluteFill>
  );
}

function SceneBody({ scene }: { scene: Scene }) {
  switch (scene.id) {
    case "knowledge":
      return <Kinetic label="Rodri · independent shirt maker" title="He knows every invoice." />;
    case "math":
      return <MathScene />;
    case "hidden":
      return <HiddenScene />;
    case "night":
      return <CinemaShot file="film/05-night.mp4" drift={1.05} />;
    case "clarity":
      return <ClarityScene />;
    case "fix":
      return <FixScene />;
    case "relief":
      return <ReliefScene />;
    case "end":
      return <EndScene />;
    default:
      return null;
  }
}

export function MarginFilmLight() {
  let cursor = 0;
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      {timing.scenes.map((scene) => {
        const from = cursor;
        cursor += scene.durationInFrames;
        return (
          <Sequence key={scene.id} from={from} durationInFrames={scene.durationInFrames}>
            <Dark>
              <SceneBody scene={scene} />
            </Dark>
            <Audio src={staticFile(scene.audio)} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}

export function FilmLightThumbnail() {
  return (
    <AbsoluteFill style={{ background: C.ink, fontFamily: font }}>
      <Img
        src={staticFile("film/05-night.png")}
        style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.85 }}
      />
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(90deg, rgba(8,9,10,0.94) 0%, rgba(8,9,10,0.72) 45%, rgba(8,9,10,0.15) 100%)",
          justifyContent: "center",
          padding: 72,
        }}
      >
        <div style={{ maxWidth: 760 }}>
          <div style={{ width: 34, height: 34, borderRadius: 9, background: C.text }} />
          <div
            style={{
              marginTop: 22,
              fontSize: 62,
              fontWeight: 500,
              lineHeight: 1.05,
              letterSpacing: "-0.035em",
              color: C.text,
            }}
          >
            The money the
            <br />
            invoice never showed.
          </div>
          <div style={{ marginTop: 22, fontFamily: mono, fontSize: 22, color: C.muted }}>
            margin. · margin.patmos.io
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
