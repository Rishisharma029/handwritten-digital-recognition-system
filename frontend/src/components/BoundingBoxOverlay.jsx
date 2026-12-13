import React, { useState } from "react";

/**
 * Interactive image viewer that overlays OCR bounding boxes and lets users
 * hover/select segmented lines directly on top of the source image.
 */
export default function BoundingBoxOverlay({
  imageUrl,
  boxes = [],
  activeLine,
  onSelectLine,
}) {
  const [dims, setDims] = useState({ width: 0, height: 0 });
  const [showBoxes, setShowBoxes] = useState(true);

  if (!imageUrl) {
    return (
      <div
        className="classic-card"
        style={{
          padding: "40px 24px",
          textAlign: "center",
          color: "var(--text-muted)",
          fontSize: "14px",
        }}
      >
        Source preview unavailable (loaded from saved history or multi-page PDF).
      </div>
    );
  }

  const pageOneBoxes = (boxes || []).filter((b) => !b.page || b.page === 1);

  return (
    <div className="classic-card" style={{ overflow: "hidden" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 16px",
          borderBottom: "1px solid var(--border)",
          background: "var(--bg-elevated)",
          fontSize: "14px",
        }}
      >
        <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>
          Source Image {pageOneBoxes.length > 0 ? `(${pageOneBoxes.length} Regions)` : ""}
        </span>
        {pageOneBoxes.length > 0 && (
          <button
            onClick={() => setShowBoxes(!showBoxes)}
            style={{
              padding: "5px 11px",
              borderRadius: "6px",
              fontSize: "12px",
              fontWeight: 600,
              background: showBoxes ? "var(--accent)" : "var(--bg-surface)",
              color: showBoxes ? "#fff" : "var(--text-primary)",
              border: "1px solid var(--border-strong)",
            }}
          >
            {showBoxes ? "Hide Boxes" : "Show Boxes"}
          </button>
        )}
      </div>

      <div style={{ position: "relative", background: "var(--bg-elevated)" }}>
        <img
          src={imageUrl}
          alt="Uploaded document"
          onLoad={(e) =>
            setDims({
              width: e.currentTarget.naturalWidth,
              height: e.currentTarget.naturalHeight,
            })
          }
          style={{ width: "100%", maxHeight: "460px", objectFit: "contain", display: "block" }}
        />

        {showBoxes && dims.width > 0 && pageOneBoxes.length > 0 && (
          <svg
            viewBox={`0 0 ${dims.width} ${dims.height}`}
            preserveAspectRatio="xMidYMid meet"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              pointerEvents: "none",
            }}
          >
            {pageOneBoxes.map((b, idx) => {
              const lineNum = b.line_number || idx + 1;
              const isSelected = activeLine === lineNum;
              return (
                <rect
                  key={`${lineNum}-${idx}`}
                  x={b.x}
                  y={b.y}
                  width={b.width}
                  height={b.height}
                  rx="4"
                  fill={isSelected ? "rgba(16, 185, 129, 0.22)" : "rgba(37, 99, 235, 0.08)"}
                  stroke={isSelected ? "#059669" : "#2563eb"}
                  strokeWidth={isSelected ? Math.max(3, dims.width * 0.004) : Math.max(2, dims.width * 0.0025)}
                  style={{ pointerEvents: "all", cursor: "pointer" }}
                  onMouseEnter={() => onSelectLine?.(lineNum)}
                  onClick={() => onSelectLine?.(lineNum)}
                >
                  <title>{`Line ${lineNum} (${Number(b.confidence || 0).toFixed(0)}%): ${b.text || ""}`}</title>
                </rect>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
