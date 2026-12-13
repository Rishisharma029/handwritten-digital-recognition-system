import React from "react";

export default function ConfidenceMeter({ confidence = 0, threshold = 75 }) {
  const value = Math.max(0, Math.min(100, Number(confidence) || 0));

  const getStatus = () => {
    if (value >= 90) return { label: "Excellent", color: "#16a34a" };
    if (value >= threshold) return { label: "Good", color: "#2563eb" };
    if (value >= 55) return { label: "Fair", color: "#d97706" };
    return { label: "Low", color: "#dc2626" };
  };

  const status = getStatus();

  return (
    <div
      className="classic-card"
      style={{
        width: "100%",
        padding: "18px 20px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "10px",
          fontWeight: 600,
          fontSize: "14px",
        }}
      >
        <span>OCR Confidence</span>
        <span style={{ color: status.color }}>
          {value.toFixed(1)}% ({status.label})
        </span>
      </div>

      <div
        style={{
          width: "100%",
          height: "10px",
          background: "var(--border)",
          borderRadius: "999px",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${value}%`,
            background: status.color,
            transition: "width 0.35s ease",
          }}
        />
      </div>
    </div>
  );
}
