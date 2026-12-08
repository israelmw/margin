import React from "react";
import { AbsoluteFill } from "remotion";
import { loadFont as loadGeist } from "@remotion/google-fonts/Geist";
import { loadFont as loadGeistMono } from "@remotion/google-fonts/GeistMono";

const geist = loadGeist();
const geistMono = loadGeistMono();

const C = {
  ink: "#0b0c0a",
  surface: "#111310",
  line: "rgba(255,255,255,0.12)",
  text: "#edeee8",
  muted: "#9ba192",
  faint: "#6b7064",
  lime: "#b7f36b",
};

export function Thumbnail() {
  return (
    <AbsoluteFill
      style={{ background: C.ink, fontFamily: geist.fontFamily, padding: 56 }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 44, height: 44, borderRadius: 11, background: C.lime }} />
          <div style={{ color: C.text, fontSize: 32, fontWeight: 600, letterSpacing: -0.8 }}>
            margin.
          </div>
        </div>
        <div style={{ color: C.faint, fontSize: 20 }}>eve Builder Challenge</div>
      </div>

      <div style={{ display: "flex", gap: 44, marginTop: 54, alignItems: "center" }}>
        <div style={{ flex: 1.1 }}>
          <div style={{ color: C.lime, fontSize: 22 }}>The autonomous profit engineer</div>
          <div
            style={{
              color: C.text,
              fontSize: 64,
              fontWeight: 600,
              lineHeight: 1.06,
              letterSpacing: -2,
              marginTop: 18,
            }}
          >
            You did everything right.
            <br />
            So why are you
            <br />
            losing <span style={{ color: C.lime }}>money?</span>
          </div>
          <div style={{ color: C.muted, fontSize: 24, marginTop: 22, lineHeight: 1.45 }}>
            The $25 product that only makes $1.
          </div>
        </div>
        <div
          style={{
            flex: 1,
            border: `1px solid ${C.line}`,
            background: C.surface,
            borderRadius: 20,
            padding: 30,
          }}
        >
          <div style={{ color: C.muted, fontSize: 20 }}>Summit Insulated Bottle · NS-BTL-025</div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 24, fontSize: 24 }}>
            <span style={{ color: C.muted }}>Reported gross margin</span>
            <span style={{ color: C.faint, textDecoration: "line-through" }}>60.0%</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14, fontSize: 24 }}>
            <span style={{ color: C.muted }}>Landed cost</span>
            <span style={{ color: C.text, fontFamily: geistMono.fontFamily }}>$13.00</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14, fontSize: 24 }}>
            <span style={{ color: C.muted }}>Contribution profit</span>
            <span style={{ color: C.lime, fontFamily: geistMono.fontFamily }}>$1.00</span>
          </div>
          <div
            style={{
              marginTop: 24,
              borderTop: `1px solid ${C.line}`,
              paddingTop: 22,
              display: "flex",
              alignItems: "baseline",
              justifyContent: "space-between",
            }}
          >
            <span style={{ color: C.text, fontSize: 24 }}>Contribution margin</span>
            <span style={{ color: C.lime, fontSize: 64, fontWeight: 700 }}>4.0%</span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}
