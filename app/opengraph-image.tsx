import { ImageResponse } from "next/og";

export const alt = "margin — the autonomous profit engineer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0b0c0a",
          color: "#edeee8",
          padding: "72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "12px",
              background: "#b7f36b",
              color: "#0b0c0a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "32px",
              fontWeight: 700,
            }}
          >
            m
          </div>
          <div style={{ fontSize: "30px", fontWeight: 600 }}>margin</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: "68px",
              fontWeight: 600,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
            }}
          >
            Your sales are growing.
            <br />
            <span style={{ color: "#9ba192" }}>Are your profits?</span>
          </div>
          <div style={{ fontSize: "26px", color: "#9ba192", maxWidth: "820px" }}>
            The autonomous profit engineer for modern commerce. Know what every product really costs.
          </div>
        </div>
        <div style={{ display: "flex", gap: "12px", fontSize: "20px", color: "#b7f36b" }}>
          <span>Shopify-first</span>
          <span style={{ color: "#6b7064" }}>·</span>
          <span>ERP-agnostic</span>
          <span style={{ color: "#6b7064" }}>·</span>
          <span>Built with eve</span>
        </div>
      </div>
    ),
    size,
  );
}
