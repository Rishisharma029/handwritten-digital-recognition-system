import React from "react";
import { Cpu, FileText, ShieldCheck, Sparkles, Workflow } from "lucide-react";

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "EXIF-Aware Ingestion",
    desc: "Normalizes phone camera orientation, decodes multi-page PDFs via PyMuPDF, and validates extensions and sizes.",
  },
  {
    step: "02",
    title: "Shadow Removal & Deskew",
    desc: "Applies morphological illumination correction, dark-ink angle deskewing, and gentle CLAHE stroke enhancement.",
  },
  {
    step: "03",
    title: "Dual-Stage Line Segmentation",
    desc: "Groups CRAFT word detections via adaptive center-density valleys, with horizontal ink-projection fallback.",
  },
  {
    step: "04",
    title: "Batched Sequence Decoding",
    desc: "Runs TrOCR Base/Large (with beam search), EasyOCR, PaddleOCR, Tesseract, Vision LLM, or WebAssembly Browser OCR.",
  },
  {
    step: "05",
    title: "Postprocessing & Calibration",
    desc: "Merges hyphenated line wraps, preserves acronyms/punctuation, and computes token-probability confidence scores.",
  },
  {
    step: "06",
    title: "Interactive Edit & Multi-Export",
    desc: "Inspect line bounding boxes, edit text inline, save to SQLite/PostgreSQL or local history, and export PDF/DOCX/MD/TXT/JSON.",
  },
];

export default function About() {
  return (
    <div style={{ maxWidth: "960px", margin: "0 auto", padding: "24px", animation: "fadeIn 0.4s ease both" }}>
      <div style={{ marginBottom: "32px" }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "4px 12px",
            borderRadius: "99px",
            background: "rgba(99,102,241,0.14)",
            border: "1px solid rgba(99,102,241,0.28)",
            color: "var(--accent-light)",
            fontSize: "12px",
            fontWeight: 600,
            marginBottom: "12px",
          }}
        >
          <Sparkles size={13} /> System Architecture & Specs
        </div>
        <h1 style={{ fontSize: "30px", fontWeight: 800, color: "var(--text-primary)", marginBottom: "8px" }}>
          About Handwritten Digital Recognition System
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "15px", lineHeight: 1.7 }}>
          HDRS is an AI-powered optical character recognition platform designed to convert cursive
          handwriting, multi-line class notes, forms, and scanned PDFs into editable digital text.
        </p>
      </div>

      {/* Pipeline */}
      <div className="glass-card" style={{ padding: "28px", marginBottom: "24px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
          <Workflow size={20} color="var(--accent-light)" />
          <h2 style={{ fontSize: "19px", fontWeight: 700, color: "var(--text-primary)" }}>
            End-to-End Recognition Pipeline
          </h2>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: "14px",
          }}
        >
          {PIPELINE_STEPS.map((s) => (
            <div
              key={s.step}
              style={{
                padding: "18px",
                borderRadius: "14px",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
              }}
            >
              <div
                className="gradient-text"
                style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "0.08em", marginBottom: "6px" }}
              >
                STEP {s.step}
              </div>
              <div style={{ fontWeight: 700, fontSize: "14px", color: "var(--text-primary)", marginBottom: "6px" }}>
                {s.title}
              </div>
              <div style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                {s.desc}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Model & Formats */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        <div className="glass-card" style={{ padding: "24px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
            <Cpu size={18} color="#34d399" />
            <h3 style={{ fontSize: "16px", fontWeight: 700, color: "var(--text-primary)" }}>
              Supported Engines
            </h3>
          </div>
          <ul style={{ listStyle: "none", display: "grid", gap: "8px", fontSize: "13px", color: "var(--text-secondary)" }}>
            <li><strong>TrOCR Base / Large:</strong> Vision Encoder-Decoder tuned on IAM handwriting</li>
            <li><strong>EasyOCR:</strong> Multilingual CRAFT detector + CRNN recognizer</li>
            <li><strong>PaddleOCR:</strong> Structured document OCR (v2 & v3+ compatible)</li>
            <li><strong>Tesseract OCR:</strong> Classic engine for crisp printed scans</li>
            <li><strong>Vision LLM:</strong> Optional Gemini / OpenAI multimodal transcription</li>
            <li><strong>Browser OCR (WASM):</strong> Client-side Tesseract.js fallback on GitHub Pages</li>
          </ul>
        </div>

        <div className="glass-card" style={{ padding: "24px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
            <FileText size={18} color="#818cf8" />
            <h3 style={{ fontSize: "16px", fontWeight: 700, color: "var(--text-primary)" }}>
              Supported Formats
            </h3>
          </div>
          <div style={{ display: "grid", gap: "12px", fontSize: "13px", color: "var(--text-secondary)" }}>
            <div>
              <div style={{ fontWeight: 600, color: "var(--text-primary)", marginBottom: "4px" }}>
                Input Documents (Up to 25 MB)
              </div>
              JPG, JPEG, PNG, BMP, TIFF, WEBP, and Multi-Page PDFs
            </div>
            <div>
              <div style={{ fontWeight: 600, color: "var(--text-primary)", marginBottom: "4px" }}>
                Export Formats
              </div>
              PDF Report, Word (DOCX), Markdown (.md), Plain Text (.txt), JSON (.json)
            </div>
          </div>
        </div>
      </div>

      {/* Security & Privacy */}
      <div className="glass-card" style={{ padding: "22px 24px", display: "flex", alignItems: "flex-start", gap: "14px" }}>
        <ShieldCheck size={22} color="#14b8a6" style={{ flexShrink: 0, marginTop: "2px" }} />
        <div>
          <h3 style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-primary)", marginBottom: "4px" }}>
            Privacy & Deployment Modes
          </h3>
          <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.65 }}>
            Run 100% locally via FastAPI + SQLite/PostgreSQL or Docker, point the GitHub Pages UI to your own
            hosted API URL in Settings, or use In-Browser WASM mode where images never leave your device.
          </p>
        </div>
      </div>
    </div>
  );
}
