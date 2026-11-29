import { ImageResponse } from "next/og";

export const alt = "Overseas: find your way abroad";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "#090A0D",
          color: "#F4ECE0",
        }}
      >
        <div style={{ fontSize: 28, letterSpacing: 4, color: "#64B5D6" }}>OVERSEAS</div>
        <div style={{ fontSize: 84, marginTop: 24, lineHeight: 1.1 }}>Find your way abroad.</div>
        <div style={{ fontSize: 34, marginTop: 28, color: "#B4BCC8" }}>
          Check scholarships against your CV. Plans stay in your browser.
        </div>
      </div>
    ),
    size,
  );
}
