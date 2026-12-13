import React from "react";
import { Link } from "react-router-dom";

const FEATURES = [
  {
    title: "Handwritten & Cursive OCR",
    description:
      "Recognize multi-line handwritten notes using Microsoft TrOCR with density-valley line segmentation.",
  },
  {
    title: "Multi-Page PDF & CV Cleanup",
    description:
      "EXIF auto-orientation, morphological shadow removal, dark-ink deskewing, and multi-page PDF rendering.",
  },
  {
    title: "Multiple OCR Engines",
    description:
      "Choose between TrOCR Base/Large, EasyOCR, PaddleOCR, Tesseract, optional Vision LLMs, and Browser WASM OCR.",
  },
  {
    title: "Offline Browser OCR Fallback",
    description:
      "Run client-side Tesseract.js OCR directly inside your browser even when no Python backend is running.",
  },
  {
    title: "Interactive Line Inspector",
    description:
      "Inspect detected bounding boxes on your scan, compare raw vs spell-checked text, and edit inline.",
  },
  {
    title: "Multi-Format Exports",
    description:
      "Download formatted reports in PDF, DOCX, Markdown, TXT, and JSON.",
  },
];

const ENGINES = [
  "TrOCR Base",
  "TrOCR Large",
  "EasyOCR",
  "PaddleOCR",
  "Tesseract",
  "Vision LLM",
  "Browser WASM",
];

function StatCard({ title, value }) {
  return (
    <div
      className="classic-card"
      style={{
        padding: "26px 20px",
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: "34px", fontWeight: 800, color: "var(--accent)", marginBottom: "8px" }}>
        {value}
      </div>
      <div style={{ fontSize: "14px", color: "var(--text-secondary)", fontWeight: 500 }}>{title}</div>
    </div>
  );
}

export default function Home() {
  return (
    <div style={{ maxWidth: "1160px", margin: "12px auto", padding: "8px" }}>
      {/* Classic Solid Blue Hero */}
      <div
        style={{
          textAlign: "center",
          padding: "64px 24px",
          background: "var(--accent)",
          color: "#ffffff",
          borderRadius: "18px",
          boxShadow: "var(--shadow-md)",
        }}
      >
        <h1 style={{ fontSize: "clamp(28px, 4.5vw, 44px)", fontWeight: 800, marginBottom: "16px" }}>
          Handwritten Digital Recognition System
        </h1>

        <p
          style={{
            fontSize: "18px",
            maxWidth: "780px",
            margin: "0 auto 32px",
            lineHeight: 1.6,
            opacity: 0.95,
          }}
        >
          OCR platform for converting handwritten notes, camera captures, printed scans, and multi-page
          PDFs into editable, exportable digital text.
        </p>

        <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
          <Link to="/upload">
            <button
              style={{
                padding: "14px 30px",
                fontSize: "16px",
                border: "none",
                borderRadius: "10px",
                background: "#ffffff",
                color: "#2563eb",
                fontWeight: 700,
              }}
            >
              Start Recognition
            </button>
          </Link>

          <Link to="/about">
            <button
              style={{
                padding: "14px 26px",
                fontSize: "16px",
                border: "1px solid rgba(255,255,255,0.5)",
                borderRadius: "10px",
                background: "transparent",
                color: "#ffffff",
                fontWeight: 600,
              }}
            >
              Learn More
            </button>
          </Link>
        </div>
      </div>

      {/* Statistics */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "18px",
          marginTop: "36px",
        }}
      >
        <StatCard title="OCR Engines" value="6+" />
        <StatCard title="Export Formats" value="5" />
        <StatCard title="Supported Inputs" value="7+" />
        <StatCard title="Version" value="2.0.0" />
      </div>

      {/* Features */}
      <h2 style={{ marginTop: "48px", marginBottom: "20px", fontSize: "24px", fontWeight: 700 }}>
        Features
      </h2>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "18px",
        }}
      >
        {FEATURES.map((f) => (
          <div key={f.title} className="classic-card" style={{ padding: "24px" }}>
            <h3 style={{ fontSize: "17px", fontWeight: 700, marginBottom: "8px", color: "var(--text-primary)" }}>
              {f.title}
            </h3>
            <p style={{ fontSize: "14px", color: "var(--text-secondary)", lineHeight: 1.6 }}>
              {f.description}
            </p>
          </div>
        ))}
      </div>

      {/* OCR Workflow */}
      <h2 style={{ marginTop: "48px", marginBottom: "16px", fontSize: "24px", fontWeight: 700 }}>
        OCR Workflow
      </h2>

      <div className="classic-card" style={{ padding: "24px" }}>
        <pre
          style={{
            whiteSpace: "pre-wrap",
            fontSize: "14px",
            lineHeight: 1.7,
            fontFamily: "'Courier New', Courier, monospace",
            color: "var(--text-secondary)",
          }}
        >
{`Upload / Camera / Paste
   ↓
EXIF Auto-Orient + Shadow Removal + Deskew
   ↓
Line Segmentation (CRAFT Valleys / Projection)
   ↓
OCR Engine (TrOCR / EasyOCR / Paddle / Tesseract / Vision LLM / Browser WASM)
   ↓
Postprocessing + Confidence Calibration
   ↓
Interactive Inspector & Export (PDF / DOCX / MD / TXT / JSON)`}
        </pre>
      </div>

      {/* Supported Engines */}
      <h2 style={{ marginTop: "48px", marginBottom: "16px", fontSize: "24px", fontWeight: 700 }}>
        Supported OCR Engines
      </h2>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
        {ENGINES.map((eng) => (
          <div
            key={eng}
            style={{
              background: "var(--accent)",
              color: "#ffffff",
              padding: "10px 20px",
              borderRadius: "30px",
              fontWeight: 600,
              fontSize: "14px",
            }}
          >
            {eng}
          </div>
        ))}
      </div>

      {/* Footer */}
      <div
        style={{
          textAlign: "center",
          marginTop: "60px",
          padding: "24px",
          color: "var(--text-muted)",
          borderTop: "1px solid var(--border)",
        }}
      >
        <h3 style={{ marginBottom: "6px", color: "var(--text-primary)" }}>
          Handwritten Digital Recognition System
        </h3>
        <p style={{ fontSize: "14px" }}>
          Built with FastAPI · React · OpenCV · PyTorch · TrOCR · EasyOCR · Tesseract.js
        </p>
      </div>
    </div>
  );
}
