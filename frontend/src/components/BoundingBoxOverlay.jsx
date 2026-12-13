import React, { useState } from "react";

/**
 * Interactive image viewer that overlays OCR bounding boxes and lets users
 * hover/select segmented lines directly on top of the source scan.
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
        style={{
          padding: "40px 24px",
          textAlign: "center",
          background: "var(--bg-glass)",
          border: "1px solid var(--border)",
          borderRadius: "16px",
          color: "var(--text-muted)",
          fontSize: "13px",
        }}
      >
        Source preview unavailable (e.g. loaded from saved history or multi-page PDF).
      </div>
    );
  }

  const pageOneBoxes = (boxes || []).filter((b) => !b.page || b.page === 1);

  return (
    <div
      style={{
        background: "var(--bg-glass)",
        border: "1px solid var(--border)",
        borderRadius: "16px",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 16px",
          borderBottom: "1px solid var(--border)",
          fontSize: "13px",
        }}
      >
        <span style={{ fontWeight: 600, color: "var(--text-secondary)" }}>
          Source Image {pageOneBoxes.length > 0 ? `· ${pageOneBoxes.length} Regions` : ""}
        </span>
        {pageOneBoxes.length > 0 && (
          <button
            onClick={() => setShowBoxes(!showBoxes)}
            style={{
              padding: "4px 10px",
              borderRadius: "7px",
              fontSize: "12px",
              fontWeight: 600,
              background: showBoxes ? "rgba(99,102,241,0.18)" : "var(--bg-elevated)",
              color: showBoxes ? "var(--accent-light)" : "var(--text-secondary)",
              border: "1px solid var(--border)",
            }}
          >
            {showBoxes ? "Hide Boxes" : "Show Boxes"}
          </button>
        )}
      </div>

      <div style={{ position: "relative", background: "rgba(0,0,0,0.2)" }}>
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
                  fill={isSelected ? "rgba(20, 184, 166, 0.24)" : "rgba(99, 102, 241, 0.08)"}
                  stroke={isSelected ? "#14b8a6" : "#818cf8"}
                  strokeWidth={isSelected ? Math.max(3, dims.width * 0.004) : Math.max(2, dims.width * 0.0025)}
                  style={{ pointerEvents: "all", cursor: "pointer", transition: "all 0.15s" }}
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
