import React from "react";
import { AbsoluteFill } from "remotion";

const C = {
  ink: "#0b0c0a",
  surface: "#111310",
  line: "rgba(255,255,255,0.12)",
  text: "#edeee8",
  muted: "#9ba192",
  faint: "#6b7064",
  lime: "#b7f36b",
};
const font = "'Helvetica Neue', Helvetica, Arial, sans-serif";

export function Thumbnail() {
  return (
    <AbsoluteFill style={{ background: C.ink, fontFamily: font, padding: 56 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 12,
              background: C.lime,
              color: C.ink,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 34,
              fontWeight: 800,
            }}
          >
            m
          </div>
          <div style={{ color: C.text, fontSize: 30, fontWeight: 600 }}>margin</div>
        </div>
        <div style={{ color: C.faint, fontSize: 20 }}>eve Builder Challenge</div>
      </div>

      <div style={{ display: "flex", gap: 44, marginTop: 54, alignItems: "center" }}>
        <div style={{ flex: 1.1 }}>
          <div style={{ color: C.lime, fontSize: 20, letterSpacing: 3, textTransform: "uppercase" }}>
            The autonomous profit engineer
          </div>
          <div style={{ color: C.text, fontSize: 64, fontWeight: 600, lineHeight: 1.06, marginTop: 18 }}>
            The $25 product
            <br />
            that makes <span style={{ color: C.lime }}>$1</span>.
          </div>
          <div style={{ color: C.muted, fontSize: 24, marginTop: 22, lineHeight: 1.45 }}>
            Invoice → landed cost → durable approval → verified action.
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
            <span style={{ color: C.muted }}>Apparent gross margin</span>
            <span style={{ color: C.faint, textDecoration: "line-through" }}>60.0%</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14, fontSize: 24 }}>
            <span style={{ color: C.muted }}>Landed cost</span>
            <span style={{ color: C.text, fontFamily: "monospace" }}>$13.00</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14, fontSize: 24 }}>
            <span style={{ color: C.muted }}>Contribution profit</span>
            <span style={{ color: C.lime, fontFamily: "monospace" }}>$1.00</span>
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
