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
import timing from "./timing.json";

const C = {
  ink: "#0b0c0a",
  surface: "#111310",
  line: "rgba(255,255,255,0.10)",
  text: "#edeee8",
  muted: "#9ba192",
  faint: "#6b7064",
  lime: "#b7f36b",
  danger: "#f87171",
  warn: "#fbbf24",
  info: "#7dd3fc",
};

const font = "'Helvetica Neue', Helvetica, Arial, sans-serif";

const panel: React.CSSProperties = {
  background: "rgba(11,12,10,0.97)",
  border: `1px solid ${C.line}`,
  borderRadius: 20,
  padding: 30,
  boxShadow: "0 24px 80px rgba(0,0,0,0.45)",
};

function Caption({ text }: { text: string }) {
  return (
    <div
      style={{
        position: "absolute",
        bottom: 54,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        padding: "0 140px",
      }}
    >
      <div
        style={{
          background: "rgba(0,0,0,0.66)",
          border: `1px solid ${C.line}`,
          borderRadius: 12,
          padding: "14px 26px",
          color: C.text,
          fontSize: 30,
          lineHeight: 1.35,
          textAlign: "center",
          maxWidth: 1500,
          fontFamily: font,
        }}
      >
        {text}
      </div>
    </div>
  );
}

function Brand({ size = 56 }: { size?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <div
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.24,
          background: C.lime,
          color: C.ink,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: size * 0.62,
          fontWeight: 800,
          fontFamily: font,
        }}
      >
        m
      </div>
      <div style={{ color: C.text, fontSize: size * 0.55, fontWeight: 600, fontFamily: font }}>margin</div>
    </div>
  );
}

function Scene1() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const first = spring({ frame, fps, config: { damping: 200 } });
  const second = spring({ frame: frame - 18, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill style={{ background: C.ink, fontFamily: font }}>
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
        }}
      />
      <div style={{ position: "absolute", top: 90, left: 110 }}>
        <Brand />
      </div>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 120px",
        }}
      >
        <div
          style={{
            opacity: first,
            transform: "translateY(0px)",
            color: C.text,
            fontSize: 88,
            fontWeight: 600,
            letterSpacing: "-0.03em",
            lineHeight: 1.08,
          }}
        >
          Your sales are growing.
        </div>
        <div
          style={{
            opacity: second,
            color: C.muted,
            fontSize: 88,
            fontWeight: 600,
            letterSpacing: "-0.03em",
            lineHeight: 1.08,
            marginTop: 12,
          }}
        >
          Are your profits?
        </div>
      </div>
    </AbsoluteFill>
  );
}

function VideoScene({
  clip,
  children,
}: {
  clip: string;
  children?: React.ReactNode;
}) {
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <OffthreadVideo
        src={staticFile(`clips/${clip}.mp4`)}
        muted
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
      <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(11,12,10,0.86) 0%, rgba(11,12,10,0.35) 48%, rgba(11,12,10,0.10) 100%)" }} />
      {children}
    </AbsoluteFill>
  );
}

function MetricCard({
  label,
  value,
  sub,
  tone = C.text,
  strike = false,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: string;
  strike?: boolean;
}) {
  return (
    <div
      style={{
        border: `1px solid ${C.line}`,
        background: "rgba(17,19,16,0.92)",
        borderRadius: 16,
        padding: "22px 26px",
        minWidth: 240,
      }}
    >
      <div style={{ color: C.faint, fontSize: 20, textTransform: "uppercase", letterSpacing: 2 }}>{label}</div>
      <div
        style={{
          color: tone,
          fontSize: 54,
          fontWeight: 600,
          marginTop: 8,
          textDecoration: strike ? "line-through" : "none",
        }}
      >
        {value}
      </div>
      {sub ? <div style={{ color: C.muted, fontSize: 22, marginTop: 8 }}>{sub}</div> : null}
    </div>
  );
}

function Scene2() {
  return (
    <VideoScene clip="dashboard">
      <div
        style={{
          position: "absolute",
          top: 100,
          left: 110,
          display: "flex",
          flexDirection: "column",
          gap: 20,
          ...panel,
        }}
      >
        <div style={{ color: C.lime, fontSize: 22, letterSpacing: 3, textTransform: "uppercase" }}>
          Northstar Supply · Live product
        </div>
        <div style={{ color: C.text, fontSize: 52, fontWeight: 600, maxWidth: 760, lineHeight: 1.1 }}>
          Summit Insulated Bottle — 25 oz
        </div>
        <div style={{ display: "flex", gap: 18, marginTop: 12 }}>
          <MetricCard label="Selling price" value="$25.00" />
          <MetricCard label="Reported cost" value="$10.00" tone={C.muted} />
          <MetricCard label="Apparent gross margin" value="60.0%" tone={C.muted} strike />
        </div>
      </div>
    </VideoScene>
  );
}

function Scene3() {
  const frame = useCurrentFrame();
  const tools = [
    ["extractInvoiceData", "1 line · 100 units · totals validated"],
    ["reconcileInvoice", "Matched PO-2401 · no overcharge"],
    ["calculateLandedCost", "$1,300 landed total → $13.00 / unit"],
    ["calculateContributionMargin", "$1.00 contribution · 4.0%"],
  ];
  const active = Math.min(tools.length - 1, Math.floor(frame / 75));
  return (
    <VideoScene clip="investigation">
      <div style={{ position: "absolute", top: 150, left: 110, width: 720, ...panel }}>
        <div style={{ color: C.lime, fontSize: 22, letterSpacing: 3, textTransform: "uppercase" }}>
          Eve-powered investigation
        </div>
        <div style={{ color: C.text, fontSize: 50, fontWeight: 600, marginTop: 14, lineHeight: 1.12 }}>
          Invoice received. Margin goes to work.
        </div>
        <div style={{ marginTop: 30, display: "flex", flexDirection: "column", gap: 12 }}>
          {tools.map(([name, detail], index) => (
            <div
              key={name}
              style={{
                border: `1px solid ${index <= active ? "rgba(183,243,107,0.35)" : C.line}`,
                background: index <= active ? "rgba(183,243,107,0.07)" : "rgba(17,19,16,0.85)",
                borderRadius: 12,
                padding: "16px 20px",
                opacity: index <= active ? 1 : 0.45,
              }}
            >
              <div style={{ color: C.text, fontSize: 25, fontFamily: "monospace" }}>{name}</div>
              <div style={{ color: C.muted, fontSize: 21, marginTop: 4 }}>{detail}</div>
            </div>
          ))}
        </div>
      </div>
    </VideoScene>
  );
}

function Scene4() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const reveal = spring({ frame, fps, config: { damping: 200 } });
  const margin = interpolate(frame, [20, 90], [60, 4], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const rows = [
    ["Selling price", "$25.00", C.text],
    ["Landed acquisition cost", "−$13.00", C.muted],
    ["Shipping + advertising + returns", "−$10.00", C.muted],
    ["Payment fee (4%)", "−$1.00", C.muted],
  ];
  return (
    <AbsoluteFill style={{ background: C.ink, fontFamily: font, padding: "90px 110px" }}>
      <div style={{ color: C.lime, fontSize: 22, letterSpacing: 3, textTransform: "uppercase" }}>
        The $25 product that makes $1
      </div>
      <div style={{ display: "flex", gap: 70, marginTop: 44, alignItems: "stretch" }}>
        <div
          style={{
            flex: 1,
            border: `1px solid ${C.line}`,
            background: C.surface,
            borderRadius: 18,
            padding: 34,
          }}
        >
          <div style={{ color: C.text, fontSize: 30, fontWeight: 600 }}>Real unit economics</div>
          <div style={{ marginTop: 22 }}>
            {rows.map(([label, value, color]) => (
              <div
                key={label}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  borderBottom: `1px solid ${C.line}`,
                  padding: "16px 0",
                  color,
                  fontSize: 27,
                }}
              >
                <span>{label}</span>
                <span style={{ fontFamily: "monospace" }}>{value}</span>
              </div>
            ))}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "20px 0 0",
                color: C.lime,
                fontSize: 32,
                fontWeight: 600,
              }}
            >
              <span>Contribution profit</span>
              <span style={{ fontFamily: "monospace" }}>$1.00</span>
            </div>
          </div>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 26 }}>
          <div style={{ color: C.muted, fontSize: 26 }}>Reported gross margin</div>
          <div style={{ color: C.faint, fontSize: 84, fontWeight: 600, textDecoration: "line-through" }}>60.0%</div>
          <div style={{ color: C.text, fontSize: 26, marginTop: 10 }}>Actual contribution margin</div>
          <div style={{ color: C.lime, fontSize: 120, fontWeight: 700, letterSpacing: "-0.04em", opacity: reveal }}>
            {margin.toFixed(1)}%
          </div>
          <div style={{ color: C.faint, fontSize: 21, maxWidth: 560 }}>
            Estimated. Advertising and expected returns are estimates, not accounting facts.
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function Scene5() {
  return (
    <VideoScene clip="approval">
      <div style={{ position: "absolute", top: 150, left: 110, width: 760, ...panel }}>
        <div style={{ color: C.warn, fontSize: 22, letterSpacing: 3, textTransform: "uppercase" }}>
          Durable human approval
        </div>
        <div style={{ color: C.text, fontSize: 50, fontWeight: 600, marginTop: 14, lineHeight: 1.12 }}>
          Exact changes. Explicit authorization.
        </div>
        <div
          style={{
            marginTop: 28,
            border: `1px solid rgba(251,191,36,0.35)`,
            background: "rgba(17,19,16,0.94)",
            borderRadius: 16,
            padding: 26,
          }}
        >
          {[
            ["Operational cost", "$10.00", "$13.00"],
            ["Selling price", "$25.00", "$30.27"],
          ].map(([label, before, after]) => (
            <div
              key={label}
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "12px 0",
                borderBottom: `1px solid ${C.line}`,
                fontSize: 27,
              }}
            >
              <span style={{ color: C.muted }}>{label}</span>
              <span style={{ fontFamily: "monospace" }}>
                <span style={{ color: C.faint, textDecoration: "line-through", marginRight: 18 }}>{before}</span>
                <span style={{ color: C.lime }}>{after}</span>
              </span>
            </div>
          ))}
          <div style={{ color: C.faint, fontSize: 20, marginTop: 18 }}>
            Payload-hash bound · expires · cannot approve its own action
          </div>
        </div>
        <div
          style={{
            marginTop: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            border: `1px solid ${C.line}`,
            borderRadius: 999,
            padding: "10px 18px",
            color: C.muted,
            fontSize: 21,
            background: "rgba(17,19,16,0.9)",
          }}
        >
          Browser reloaded — the workflow is still waiting
        </div>
      </div>
    </VideoScene>
  );
}

function Scene6() {
  const frame = useCurrentFrame();
  const checks = [
    "Cost updated through the reference ERP",
    "Price updated through the demo storefront",
    "Read-after-write verification passed",
    "Audit record written",
  ];
  const active = Math.min(checks.length, Math.floor(frame / 55) + 1);
  return (
    <VideoScene clip="execution">
      <div style={{ position: "absolute", top: 150, left: 110, width: 760, ...panel }}>
        <div style={{ color: C.lime, fontSize: 22, letterSpacing: 3, textTransform: "uppercase" }}>
          Approved · executed · verified
        </div>
        <div style={{ color: C.text, fontSize: 50, fontWeight: 600, marginTop: 14, lineHeight: 1.12 }}>
          The durable workflow resumes.
        </div>
        <div style={{ marginTop: 30, display: "flex", flexDirection: "column", gap: 14 }}>
          {checks.map((check, index) => (
            <div
              key={check}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 16,
                opacity: index < active ? 1 : 0.3,
                color: C.text,
                fontSize: 28,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 999,
                  background: index < active ? C.lime : "transparent",
                  border: `1px solid ${index < active ? C.lime : C.line}`,
                  color: C.ink,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 22,
                  fontWeight: 800,
                }}
              >
                {index < active ? "✓" : ""}
              </div>
              {check}
            </div>
          ))}
        </div>
      </div>
    </VideoScene>
  );
}

function Scene7() {
  const frame = useCurrentFrame();
  const steps = ["Commerce events", "Eve agents", "Financial tools", "Approval", "Execution", "Verification"];
  const active = Math.min(steps.length - 1, Math.floor(frame / 45));
  return (
    <VideoScene clip="schedule">
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "70px 110px 150px" }}>
        <div style={{ ...panel, maxWidth: 1050 }}>
          <div style={{ color: C.lime, fontSize: 22, letterSpacing: 3, textTransform: "uppercase" }}>
            Continuous profit protection
          </div>
          <div style={{ color: C.text, fontSize: 50, fontWeight: 600, marginTop: 14 }}>
            A follow-up review is scheduled. The work continues.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            border: `1px solid ${C.line}`,
            background: "rgba(11,12,10,0.9)",
            borderRadius: 18,
            padding: "26px 30px",
          }}
        >
          {steps.map((step, index) => (
            <React.Fragment key={step}>
              <div
                style={{
                  color: index <= active ? C.lime : C.muted,
                  fontSize: 23,
                  fontWeight: index <= active ? 600 : 400,
                  whiteSpace: "nowrap",
                }}
              >
                {step}
              </div>
              {index < steps.length - 1 ? <div style={{ color: C.faint, fontSize: 22 }}>→</div> : null}
            </React.Fragment>
          ))}
        </div>
      </div>
    </VideoScene>
  );
}

function Scene8() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const reveal = spring({ frame, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill style={{ background: C.ink, fontFamily: font }}>
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 26,
          opacity: reveal,
        }}
      >
        <Brand size={84} />
        <div style={{ color: C.text, fontSize: 46, fontWeight: 500, marginTop: 12 }}>
          The autonomous profit engineer.
        </div>
        <div style={{ color: C.muted, fontSize: 28 }}>Shopify-first. ERP-agnostic. Built with eve.</div>
        <div style={{ display: "flex", gap: 18, marginTop: 26 }}>
          <div
            style={{
              border: `1px solid ${C.line}`,
              borderRadius: 999,
              padding: "14px 26px",
              color: C.lime,
              fontSize: 25,
              background: C.surface,
            }}
          >
            margin-patmosio.vercel.app
          </div>
          <div
            style={{
              border: `1px solid ${C.line}`,
              borderRadius: 999,
              padding: "14px 26px",
              color: C.text,
              fontSize: 25,
              background: C.surface,
            }}
          >
            github.com/israelmw/margin
          </div>
        </div>
        <div style={{ color: C.faint, fontSize: 22, marginTop: 22 }}>
          Know what every product really costs. Protect every dollar of profit.
        </div>
      </div>
    </AbsoluteFill>
  );
}

const SCENE_COMPONENTS: Record<string, React.FC> = {
  opening: Scene1,
  "apparent-profit": Scene2,
  investigation: Scene3,
  "real-cost": Scene4,
  approval: Scene5,
  execution: Scene6,
  continuous: Scene7,
  closing: Scene8,
};

export function MarginDemo() {
  let cursor = 0;
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      {timing.scenes.map((scene) => {
        const from = cursor;
        cursor += scene.durationInFrames;
        const Component = SCENE_COMPONENTS[scene.id];
        return (
          <Sequence key={scene.id} from={from} durationInFrames={scene.durationInFrames}>
            <Audio src={staticFile(scene.audio)} />
            <Component />
            <Caption text={scene.text} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
