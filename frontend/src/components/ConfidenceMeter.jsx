import React from "react";

export default function ConfidenceMeter({ confidence = 0, threshold = 75 }) {
  const value = Math.max(0, Math.min(100, Number(confidence) || 0));

  const getStatus = () => {
    if (value >= 90)
      return {
        label: "Very High",
        color: "#22c55e",
        bg: "rgba(34,197,94,0.12)",
        border: "rgba(34,197,94,0.28)",
      };
    if (value >= threshold)
      return {
        label: "Good",
        color: "#14b8a6",
        bg: "rgba(20,184,166,0.12)",
        border: "rgba(20,184,166,0.28)",
      };
    if (value >= 55)
      return {
        label: "Moderate",
        color: "#f59e0b",
        bg: "rgba(245,158,11,0.12)",
        border: "rgba(245,158,11,0.28)",
      };
    return {
      label: "Low — Review Recommended",
      color: "#f43f5e",
      bg: "rgba(244,63,94,0.12)",
      border: "rgba(244,63,94,0.28)",
    };
  };

  const s = getStatus();

  return (
    <div
      style={{
        background: "var(--bg-glass)",
        border: "1px solid var(--border)",
        borderRadius: "16px",
        padding: "20px 24px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "14px",
          flexWrap: "wrap",
          gap: "8px",
        }}
      >
        <span style={{ fontWeight: 600, fontSize: "14px", color: "var(--text-secondary)" }}>
          OCR Confidence Score
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ fontSize: "24px", fontWeight: 900, color: s.color }}>
            {value.toFixed(1)}%
          </span>
          <span
            style={{
              padding: "3px 10px",
              borderRadius: "99px",
              fontSize: "12px",
              fontWeight: 700,
              background: s.bg,
              color: s.color,
              border: `1px solid ${s.border}`,
            }}
          >
            {s.label}
          </span>
        </div>
      </div>

      <div
        style={{
          height: "8px",
          background: "var(--bg-elevated)",
          borderRadius: "99px",
          overflow: "hidden",
          position: "relative",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${value}%`,
            background: "linear-gradient(90deg, #f43f5e 0%, #f59e0b 45%, #22c55e 100%)",
            borderRadius: "99px",
            transition: "width 0.8s cubic-bezier(0.4,0,0.2,1)",
            boxShadow: `0 0 10px ${s.color}55`,
            animation: "bar-grow 0.7s cubic-bezier(0.4,0,0.2,1) both",
            transformOrigin: "left",
          }}
        />
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "8px" }}>
        {["0", "25", "50", "75", "100"].map((v) => (
          <span
            key={v}
            style={{ fontSize: "10px", color: "var(--text-muted)", fontFamily: "monospace" }}
          >
            {v}%
          </span>
        ))}
      </div>
    </div>
  );
}
