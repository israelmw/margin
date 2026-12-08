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
  surface2: "#181b16",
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

const sceneById = (id: string) => {
  const scene = timing.scenes.find((item) => item.id === id);
  if (!scene) throw new Error(`Missing scene ${id}`);
  return scene;
};

function Fade({ children, frames = 5 }: { children: React.ReactNode; frames?: number }) {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, frames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
}

function TopBar({
  title,
  right,
  accent,
}: {
  title: string;
  right?: string;
  accent?: boolean;
}) {
  return (
    <div
      style={{
        height: 84,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 56px",
        borderBottom: `1px solid ${C.line}`,
        background: C.ink,
        fontFamily: font,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 22, height: 22, borderRadius: 6, background: C.lime }} />
          <span style={{ fontSize: 30, fontWeight: 600, letterSpacing: -0.6 }}>margin.</span>
        </div>
        <span style={{ fontSize: 27, color: C.text, letterSpacing: -0.3 }}>{title}</span>
      </div>
      {right ? (
        <span
          style={{
            fontSize: 23,
            color: accent ? C.lime : C.muted,
            fontFamily: right.includes("$") || right.includes("hash") ? mono : font,
          }}
        >
          {right}
        </span>
      ) : null}
    </div>
  );
}

function Caption({ text }: { text: string }) {
  return (
    <div
      style={{
        height: 128,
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
          fontSize: 33,
          lineHeight: 1.4,
          color: C.text,
          letterSpacing: -0.2,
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
        minHeight: 86,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 42,
        padding: "0 56px",
        borderTop: `1px solid ${C.line}`,
        background: C.surface,
        fontFamily: mono,
        fontSize: 27,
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

function SceneShell({
  scene,
  title,
  right,
  accent,
  children,
  context,
}: {
  scene: SceneTiming;
  title: string;
  right?: string;
  accent?: boolean;
  children: React.ReactNode;
  context?: React.ReactNode;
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

function WorkScene({ scene }: { scene: SceneTiming }) {
  return (
    <SceneShell scene={scene} title="You did the work.">
      <Fade>
        <Clip src="broll/broll-warehouse.mp4" />
      </Fade>
    </SceneShell>
  );
}

function IllusionScene({ scene }: { scene: SceneTiming }) {
  const frame = useCurrentFrame();
  const cut = Math.floor(scene.durationInFrames * 0.46);
  return (
    <SceneShell
      scene={scene}
      title="The dashboard says +$15.00 profit"
      right="60.0% reported gross margin"
    >
      {frame < cut ? (
        <Fade>
          <Clip src="broll/broll-bottle.mp4" />
        </Fade>
      ) : (
        <Clip src="clips/product.mp4" />
      )}
    </SceneShell>
  );
}

function LeakScene({ scene }: { scene: SceneTiming }) {
  const frame = useCurrentFrame();
  const cut = Math.floor(scene.durationInFrames * 0.5);
  return (
    <SceneShell scene={scene} title="Freight. Customs. Local delivery." right="INV-2401">
      {frame < cut ? (
        <Fade>
          <Clip src="broll/broll-documents.mp4" />
        </Fade>
      ) : (
        <Clip src="clips/inbox.mp4" />
      )}
    </SceneShell>
  );
}

const STAGES = ["Extract", "Match", "Reconcile", "Calculate"];

function InvestigationScene({ scene }: { scene: SceneTiming }) {
  const frame = useCurrentFrame();
  const active = Math.min(STAGES.length - 1, Math.floor((frame / scene.durationInFrames) * 4));
  return (
    <SceneShell scene={scene} title="Margin investigates" right="eve durable session" accent>
      <AbsoluteFill style={{ flexDirection: "column" }}>
        <div
          style={{
            height: 64,
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 22,
            background: C.surface,
            borderBottom: `1px solid ${C.line}`,
            fontFamily: font,
            fontSize: 23,
          }}
        >
          {STAGES.map((stage, index) => (
            <React.Fragment key={stage}>
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  color: index <= active ? C.text : C.faint,
                }}
              >
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 99,
                    background: index <= active ? C.lime : C.faint,
                  }}
                />
                {stage}
              </span>
              {index < STAGES.length - 1 ? <span style={{ color: C.faint }}>→</span> : null}
            </React.Fragment>
          ))}
        </div>
        <div style={{ flex: 1, minHeight: 0 }}>
          <Clip
            src="clips/investigation.mp4"
            style={{ transform: "scale(1.12)", transformOrigin: "55% 45%" }}
          />
        </div>
      </AbsoluteFill>
    </SceneShell>
  );
}

function MoneyRow({
  label,
  value,
  width,
  color,
  delay,
  strong,
}: {
  label: string;
  value: string;
  width: number;
  color: string;
  delay: number;
  strong?: boolean;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: frame - delay, fps, config: { damping: 200 } });
  return (
    <div style={{ opacity: enter, transform: `translateY(${(1 - enter) * 16}px)` }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          fontFamily: font,
          fontSize: strong ? 34 : 28,
          color: strong ? C.text : C.muted,
          marginBottom: 10,
        }}
      >
        <span>{label}</span>
        <span style={{ fontFamily: mono, color, fontSize: strong ? 46 : 32 }}>{value}</span>
      </div>
      <div style={{ height: strong ? 18 : 10, borderRadius: 4, background: C.surface2 }}>
        <div
          style={{
            width: `${width}%`,
            height: "100%",
            borderRadius: 4,
            background: color,
            transform: `scaleX(${enter})`,
            transformOrigin: "left",
          }}
        />
      </div>
    </div>
  );
}

function TruthScene({ scene }: { scene: SceneTiming }) {
  const frame = useCurrentFrame();
  const showContribution = frame > 70;
  return (
    <SceneShell scene={scene} title="The truth" right="NS-BTL-025">
      <AbsoluteFill
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 110px",
          gap: 90,
        }}
      >
        <div style={{ width: 900, display: "flex", flexDirection: "column", gap: 28 }}>
          <MoneyRow label="Selling price" value="$25.00" width={100} color={C.text} delay={0} />
          <MoneyRow label="Landed cost" value="−$13.00" width={52} color={C.muted} delay={14} />
          <MoneyRow
            label="Shipping, fees, ads, returns"
            value="−$11.00"
            width={44}
            color={C.muted}
            delay={28}
          />
          <MoneyRow
            label="Contribution profit"
            value="$1.00"
            width={4}
            color={C.lime}
            delay={44}
            strong
          />
        </div>
        <div style={{ width: 560, textAlign: "right", fontFamily: font }}>
          <div style={{ position: "relative", height: 150 }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                opacity: showContribution ? 0 : 1,
                fontSize: 92,
                fontWeight: 600,
                letterSpacing: -3,
                color: C.muted,
              }}
            >
              60.0%
            </div>
            <div
              style={{
                position: "absolute",
                inset: 0,
                opacity: showContribution ? 1 : 0,
                fontSize: 112,
                fontWeight: 600,
                letterSpacing: -4,
                color: C.lime,
              }}
            >
              4.0%
            </div>
          </div>
          <p style={{ margin: "8px 0 0", fontSize: 28, color: C.muted }}>
            {showContribution ? "contribution margin" : "reported gross margin"}
          </p>
          <div
            style={{
              marginTop: 42,
              display: "inline-flex",
              alignItems: "center",
              gap: 12,
              padding: "12px 18px",
              border: `1px solid ${C.line}`,
              borderRadius: 8,
              fontSize: 25,
              color: C.danger,
              opacity: frame > 105 ? 1 : 0,
            }}
          >
            14 more products affected
          </div>
        </div>
      </AbsoluteFill>
    </SceneShell>
  );
}

function DecisionScene({ scene }: { scene: SceneTiming }) {
  return (
    <SceneShell
      scene={scene}
      title="Nothing changes without you."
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
        style={{ transform: "scale(1.08)", transformOrigin: "50% 48%" }}
      />
    </SceneShell>
  );
}

function DurableScene({ scene }: { scene: SceneTiming }) {
  return (
    <SceneShell
      scene={scene}
      title="Reloaded. Still here."
      right="Durable approval"
      accent
      context={
        <>
          <span style={{ color: C.lime }}>✓ Approval survived the reload</span>
          <span style={{ color: C.muted, fontSize: 22 }}>payload 0ffca9ec…f8e2</span>
        </>
      }
    >
      <Clip
        src="clips/durable.mp4"
        style={{ transform: "scale(1.08)", transformOrigin: "50% 48%" }}
      />
    </SceneShell>
  );
}

function ExecutionScene({ scene }: { scene: SceneTiming }) {
  const frame = useCurrentFrame();
  const cut = Math.floor(scene.durationInFrames * 0.64);
  return (
    <SceneShell
      scene={scene}
      title="Approve. Execute. Verify."
      right="Read-after-write"
      accent
      context={
        <>
          <span style={{ color: C.lime }}>✓ Cost updated</span>
          <span style={{ color: C.lime }}>✓ Price updated</span>
          <span style={{ color: C.lime }}>✓ Verified</span>
          <span>$30.27</span>
        </>
      }
    >
      {frame < cut ? (
        <Clip
          src="clips/execution.mp4"
          style={{ transform: "scale(1.08)", transformOrigin: "50% 48%" }}
        />
      ) : (
        <Clip src="clips/verified.mp4" style={{ transform: "scale(1.1)", transformOrigin: "50% 40%" }} />
      )}
    </SceneShell>
  );
}

const ARCHITECTURE = [
  "Commerce events",
  "Eve agents",
  "Financial tools",
  "Approval",
  "Execution",
  "Verification",
];

function ReliefScene({ scene }: { scene: SceneTiming }) {
  const frame = useCurrentFrame();
  const cut = Math.floor(scene.durationInFrames * 0.5);
  return (
    <SceneShell scene={scene} title="The numbers hold." right="Follow-up scheduled" accent>
      {frame < cut ? (
        <Clip
          src="clips/schedule.mp4"
          style={{ transform: "scale(1.1)", transformOrigin: "55% 45%" }}
        />
      ) : (
        <AbsoluteFill
          style={{
            alignItems: "center",
            justifyContent: "center",
            background: C.ink,
            padding: "0 80px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18, fontFamily: font }}>
            {ARCHITECTURE.map((node, index) => {
              const appear = interpolate(
                frame - cut,
                [index * 7, index * 7 + 12],
                [0, 1],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
              );
              return (
                <React.Fragment key={node}>
                  <div
                    style={{
                      opacity: appear,
                      transform: `translateY(${(1 - appear) * 10}px)`,
                      padding: "18px 20px",
                      border: `1px solid ${index === 5 ? C.lime : C.line}`,
                      borderRadius: 10,
                      background: C.surface,
                      color: index === 5 ? C.lime : C.text,
                      fontSize: 24,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {node}
                  </div>
                  {index < ARCHITECTURE.length - 1 ? (
                    <span style={{ color: C.faint, fontSize: 26, opacity: appear }}>→</span>
                  ) : null}
                </React.Fragment>
              );
            })}
          </div>
        </AbsoluteFill>
      )}
    </SceneShell>
  );
}

function CloseScene({ scene }: { scene: SceneTiming }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill
      style={{
        background: C.ink,
        flexDirection: "column",
        fontFamily: font,
      }}
    >
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          opacity: enter,
          transform: `translateY(${(1 - enter) * 14}px)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <div style={{ width: 54, height: 54, borderRadius: 14, background: C.lime }} />
          <span style={{ fontSize: 108, fontWeight: 600, letterSpacing: -4 }}>margin.</span>
        </div>
        <p style={{ margin: "26px 0 0", fontSize: 36, color: C.text }}>
          The autonomous profit engineer.
        </p>
        <p style={{ margin: "14px 0 0", fontSize: 27, color: C.muted }}>
          Know what every product really costs. Protect every dollar of profit.
        </p>
        <div
          style={{
            marginTop: 48,
            display: "flex",
            gap: 34,
            fontFamily: mono,
            fontSize: 25,
            color: C.lime,
          }}
        >
          <span>margin.patmos.io</span>
          <span style={{ color: C.faint }}>·</span>
          <span>github.com/israelmw/margin</span>
        </div>
      </div>
      <Caption text={scene.text} />
    </AbsoluteFill>
  );
}

function SceneSwitch({ scene }: { scene: SceneTiming }) {
  switch (scene.id) {
    case "work":
      return <WorkScene scene={scene} />;
    case "illusion":
      return <IllusionScene scene={scene} />;
    case "leak":
      return <LeakScene scene={scene} />;
    case "investigation":
      return <InvestigationScene scene={scene} />;
    case "truth":
      return <TruthScene scene={scene} />;
    case "decision":
      return <DecisionScene scene={scene} />;
    case "durable-wait":
      return <DurableScene scene={scene} />;
    case "execution":
      return <ExecutionScene scene={scene} />;
    case "relief":
      return <ReliefScene scene={scene} />;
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
