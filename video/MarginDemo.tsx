import React from "react";
import {
  AbsoluteFill,
  Audio,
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
  surface: "#121410",
  line: "rgba(255,255,255,0.14)",
  text: "#f0f1ec",
  muted: "#a4aa9b",
  faint: "#737a6b",
  lime: "#b7f36b",
  danger: "#ff7a70",
};
const font = geist.fontFamily;
const mono = geistMono.fontFamily;

type SceneTiming = (typeof timing.scenes)[number];

function TopBar({ title, right, accent }: { title: string; right?: string; accent?: boolean }) {
  return (
    <div
      style={{
        height: 76,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 52px",
        borderBottom: `1px solid ${C.line}`,
        background: C.ink,
        fontFamily: font,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 20, height: 20, borderRadius: 5, background: C.lime }} />
          <span style={{ fontSize: 27, fontWeight: 600, letterSpacing: -0.5, color: C.text }}>margin.</span>
        </div>
        <span style={{ fontSize: 25, color: C.text }}>{title}</span>
      </div>
      {right ? (
        <span style={{ fontSize: 21, color: accent ? C.lime : C.muted }}>{right}</span>
      ) : null}
    </div>
  );
}

function Caption({ text }: { text: string }) {
  return (
    <div
      style={{
        height: 112,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "0 150px",
        borderTop: `1px solid ${C.line}`,
        background: C.ink,
      }}
    >
      <p
        style={{
          margin: 0,
          maxWidth: 1500,
          textAlign: "center",
          fontFamily: font,
          fontSize: 31,
          lineHeight: 1.35,
          color: C.text,
        }}
      >
        {text}
      </p>
    </div>
  );
}

function ContextStrip({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        minHeight: 74,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 36,
        padding: "0 52px",
        borderTop: `1px solid ${C.line}`,
        background: C.surface,
        fontFamily: mono,
        fontSize: 25,
        color: C.text,
      }}
    >
      {children}
    </div>
  );
}

function Clip({ src, style }: { src: string; style?: React.CSSProperties }) {
  return (
    <OffthreadVideo
      muted
      src={staticFile(src)}
      style={{ width: "100%", height: "100%", objectFit: "cover", ...style }}
    />
  );
}

function Shell({
  scene,
  title,
  right,
  accent,
  context,
  children,
}: {
  scene: SceneTiming;
  title: string;
  right?: string;
  accent?: boolean;
  context?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <AbsoluteFill style={{ background: C.ink, flexDirection: "column" }}>
      <TopBar title={title} right={right} accent={accent} />
      <div style={{ flex: 1, minHeight: 0, position: "relative", overflow: "hidden" }}>{children}</div>
      {context ? <ContextStrip>{context}</ContextStrip> : null}
      <Caption text={scene.text} />
    </AbsoluteFill>
  );
}

function Fade({ children }: { children: React.ReactNode }) {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 4], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
}

function MathScene({ scene, doubt }: { scene: SceneTiming; doubt?: boolean }) {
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
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 34 }}>
          <div style={{ width: 22, height: 22, borderRadius: 6, background: C.lime }} />
          <span style={{ fontFamily: font, fontSize: 30, fontWeight: 600, color: C.text }}>margin.</span>
        </div>
        <div
          style={{
            fontFamily: mono,
            fontSize: 104,
            letterSpacing: -4,
            color: C.text,
            display: "flex",
            alignItems: "baseline",
            gap: 26,
          }}
        >
          <span>$25</span>
          <span style={{ color: C.faint }}>−</span>
          <span>$10</span>
          <span style={{ color: C.faint }}>=</span>
          <span style={{ color: doubt ? C.danger : C.lime }}>$15{doubt ? "?" : ""}</span>
        </div>
        <p style={{ marginTop: 28, fontFamily: font, fontSize: 27, color: C.muted }}>
          {doubt ? "That is not the whole truth." : "The math every merchant does."}
        </p>
      </div>
      <Caption text={scene.text} />
    </AbsoluteFill>
  );
}

function TruthScene({ scene }: { scene: SceneTiming }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 180 } });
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
          transform: `scale(${0.96 + enter * 0.04})`,
        }}
      >
        <p style={{ margin: 0, fontFamily: font, fontSize: 28, color: C.muted }}>
          Contribution profit per unit
        </p>
        <div
          style={{
            fontFamily: mono,
            fontSize: 176,
            fontWeight: 600,
            letterSpacing: -7,
            color: C.lime,
            lineHeight: 1.1,
          }}
        >
          $1.00
        </div>
        <p style={{ margin: "18px 0 0", fontFamily: font, fontSize: 42, color: C.text }}>
          4.0% contribution margin
        </p>
        <p style={{ margin: "14px 0 0", fontFamily: font, fontSize: 25, color: C.faint }}>
          Not the 60% gross margin the dashboard showed.
        </p>
      </div>
      <Caption text={scene.text} />
    </AbsoluteFill>
  );
}

function CloseScene({ scene }: { scene: SceneTiming }) {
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
          <span style={{ fontFamily: font, fontSize: 96, fontWeight: 600, letterSpacing: -3.5, color: C.text }}>
            margin.
          </span>
        </div>
        <p style={{ margin: "22px 0 0", fontFamily: font, fontSize: 32, color: C.text }}>
          The autonomous profit engineer.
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
          Demo uses synthetic data. Shopify adapter ready; no store connected.
        </p>
      </div>
      <Caption text={scene.text} />
    </AbsoluteFill>
  );
}

function SceneSwitch({ scene }: { scene: SceneTiming }) {
  switch (scene.id) {
    case "hook":
      return <MathScene scene={scene} />;
    case "doubt":
      return <MathScene scene={scene} doubt />;
    case "chat":
      return (
        <Shell scene={scene} title="Ask Margin" right="live agent chat" accent>
          <Clip src="clips/chat.mp4" style={{ transform: "scale(1.1)", transformOrigin: "60% 42%" }} />
        </Shell>
      );
    case "investigation":
      return (
        <Shell scene={scene} title="Margin investigates" right="live tools" accent>
          <Clip
            src="clips/chat-tools.mp4"
            style={{ transform: "scale(1.12)", transformOrigin: "60% 38%" }}
          />
        </Shell>
      );
    case "truth":
      return <TruthScene scene={scene} />;
    case "decision":
      return (
        <Shell
          scene={scene}
          title="The exact fix"
          right="Approval required"
          context={
            <>
              <span>
                Cost <span style={{ color: C.muted }}>$10.00</span> → <span style={{ color: C.lime }}>$13.00</span>
              </span>
              <span>
                Price <span style={{ color: C.muted }}>$25.00</span> → <span style={{ color: C.lime }}>$30.27</span>
              </span>
            </>
          }
        >
          <Clip
            src="clips/decision.mp4"
            style={{ transform: "scale(1)", transformOrigin: "50% 48%" }}
          />
        </Shell>
      );
    case "approval":
      return (
        <Shell
          scene={scene}
          title="Nothing changes without your OK"
          right="Durable approval"
          accent
          context={<span style={{ color: C.lime }}>✓ Approval survived the reload</span>}
        >
          <Clip
            src="clips/durable.mp4"
            style={{ transform: "scale(1)", transformOrigin: "50% 48%" }}
          />
        </Shell>
      );
    case "execution":
      return (
        <Shell
          scene={scene}
          title="Approve. Update. Verify."
          right="Verified"
          accent
          context={
            <>
              <span style={{ color: C.lime }}>✓ Cost updated</span>
              <span style={{ color: C.lime }}>✓ Price updated</span>
              <span style={{ color: C.lime }}>✓ Verified</span>
            </>
          }
        >
          <Clip
            src="clips/execution.mp4"
            style={{ transform: "scale(1)", transformOrigin: "50% 48%" }}
          />
        </Shell>
      );
    case "follow-up":
      return (
        <Shell scene={scene} title="The numbers hold." right="Follow-up scheduled" accent>
          <Clip
            src="clips/schedule.mp4"
            style={{ transform: "scale(1)", transformOrigin: "50% 45%" }}
          />
        </Shell>
      );
    case "connections":
      return (
        <Shell
          scene={scene}
          title="Shopify adapter ready"
          right="Admin GraphQL 2026-10"
          accent
          context={
            <>
              <span>Products</span>
              <span>Inventory</span>
              <span>Orders</span>
              <span>Cost + price writes</span>
            </>
          }
        >
          <Clip
            src="clips/connections.mp4"
            style={{ transform: "scale(1)", transformOrigin: "50% 42%" }}
          />
        </Shell>
      );
    case "close":
      return <CloseScene scene={scene} />;
    default:
      return null;
  }
}

export function MarginDemo() {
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
