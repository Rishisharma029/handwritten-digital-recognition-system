import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Cpu,
  FileDown,
  Globe,
  History,
  Layers,
  Sparkles,
  Upload,
  Zap,
} from "lucide-react";

const FEATURES = [
  {
    Icon: Sparkles,
    title: "TrOCR Base & Large",
    desc: "Microsoft Vision Transformers with batched beam-search decoding and real token-probability confidence scores.",
    color: "#818cf8",
  },
  {
    Icon: Layers,
    title: "Valley Line Segmentation",
    desc: "Adaptive vertical center-density clustering plus horizontal ink-projection fallback splits multi-line cursive sheets cleanly.",
    color: "#34d399",
  },
  {
    Icon: Cpu,
    title: "6 AI & Classic Engines",
    desc: "Switch between TrOCR Base/Large, EasyOCR, PaddleOCR, Tesseract, Vision LLM (Gemini/OpenAI), and In-Browser WASM.",
    color: "#fbbf24",
  },
  {
    Icon: Globe,
    title: "Works Offline on Pages",
    desc: "Built-in Tesseract.js WebAssembly OCR fallback + sample notes run directly inside the browser with zero server setup.",
    color: "#60a5fa",
  },
  {
    Icon: FileDown,
    title: "5 Export Formats",
    desc: "Export formatted reports to PDF, Word (DOCX), Markdown (.md), TXT, or structured JSON with one click.",
    color: "#f472b6",
  },
  {
    Icon: History,
    title: "Interactive Inspector",
    desc: "Inspect line-level bounding boxes on the image, compare raw vs spell-checked text, and edit transcripts inline.",
    color: "#a78bfa",
  },
];

const TECH = [
  { name: "TrOCR", tag: "Transformer OCR", color: "#818cf8" },
  { name: "EasyOCR", tag: "CRAFT Detector", color: "#34d399" },
  { name: "PaddleOCR", tag: "Document AI", color: "#f472b6" },
  { name: "Vision LLM", tag: "Gemini / OpenAI", color: "#fbbf24" },
  { name: "FastAPI", tag: "Async Backend", color: "#14b8a6" },
  { name: "React 18 + Vite", tag: "Dual-Theme UI", color: "#60a5fa" },
  { name: "Tesseract.js", tag: "WASM Browser OCR", color: "#a78bfa" },
  { name: "OpenCV + PyMuPDF", tag: "CV & Multi-Page PDF", color: "#fb923c" },
];

const STATS = [
  { value: "6+", label: "OCR Engines" },
  { value: "5", label: "Export Formats" },
  { value: "PDF", label: "Multi-Page Scans" },
  { value: "100%", label: "Live Browser Fallback" },
];

export default function Home() {
  return (
    <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "24px", animation: "fadeIn 0.4s ease both" }}>
      {/* Hero */}
      <div
        style={{
          position: "relative",
          overflow: "hidden",
          background:
            "linear-gradient(135deg, rgba(99,102,241,0.13) 0%, rgba(20,184,166,0.08) 100%)",
          border: "1px solid rgba(99,102,241,0.24)",
          borderRadius: "24px",
          padding: "56px 32px",
          textAlign: "center",
          marginBottom: "40px",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "-60px",
            left: "-60px",
            width: "240px",
            height: "240px",
            background: "radial-gradient(circle, rgba(99,102,241,0.16) 0%, transparent 70%)",
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-60px",
            right: "-60px",
            width: "220px",
            height: "220px",
            background: "radial-gradient(circle, rgba(20,184,166,0.16) 0%, transparent 70%)",
            pointerEvents: "none",
          }}
        />

        <div style={{ position: "relative", zIndex: 1 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "6px 16px",
              borderRadius: "99px",
              marginBottom: "22px",
              background: "rgba(99,102,241,0.14)",
              border: "1px solid rgba(99,102,241,0.3)",
              fontSize: "13px",
              fontWeight: 600,
              color: "var(--accent-light)",
            }}
          >
            <Zap size={14} /> HDRS v2.0 — Multi-Engine Handwriting & Document OCR
          </div>

          <h1
            style={{
              fontSize: "clamp(30px, 5vw, 52px)",
              fontWeight: 900,
              lineHeight: 1.14,
              color: "var(--text-primary)",
              marginBottom: "18px",
              letterSpacing: "-1px",
            }}
          >
            Turn Handwriting into
            <br />
            <span className="gradient-text">Digital Text — Instantly</span>
          </h1>

          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "16px",
              maxWidth: "630px",
              margin: "0 auto 32px",
              lineHeight: 1.7,
            }}
          >
            Combines Microsoft TrOCR, adaptive shadow-removal & EXIF auto-orientation,
            multi-page PDF support, optional Vision LLMs, and an offline WebAssembly OCR
            mode that runs directly in your browser.
          </p>

          <div style={{ display: "flex", gap: "14px", justifyContent: "center", flexWrap: "wrap" }}>
            <Link
              to="/upload"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "14px 28px",
                background: "linear-gradient(135deg, var(--accent), #4f46e5)",
                color: "#fff",
                borderRadius: "12px",
                fontWeight: 700,
                fontSize: "15px",
                boxShadow: "0 8px 28px var(--accent-glow)",
              }}
            >
              <Upload size={17} /> Start Recognition
            </Link>
            <Link
              to="/about"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "14px 26px",
                background: "var(--bg-glass)",
                border: "1px solid var(--border)",
                color: "var(--text-secondary)",
                borderRadius: "12px",
                fontWeight: 600,
                fontSize: "15px",
              }}
            >
              Architecture <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))",
          gap: "14px",
          marginBottom: "48px",
        }}
      >
        {STATS.map((s) => (
          <div
            key={s.label}
            className="glass-card"
            style={{ padding: "22px", textAlign: "center" }}
          >
            <div
              className="gradient-text"
              style={{ fontSize: "34px", fontWeight: 900, marginBottom: "4px" }}
            >
              {s.value}
            </div>
            <div style={{ fontSize: "13px", color: "var(--text-muted)", fontWeight: 500 }}>
              {s.label}
            </div>
          </div>
        ))}
      </div>

      {/* Features */}
      <div style={{ marginBottom: "48px" }}>
        <h2
          style={{
            fontSize: "22px",
            fontWeight: 800,
            color: "var(--text-primary)",
            marginBottom: "20px",
          }}
        >
          Platform Capabilities
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(290px,1fr))",
            gap: "16px",
          }}
        >
          {FEATURES.map(({ Icon, title, desc, color }) => (
            <div key={title} className="glass-card" style={{ padding: "24px" }}>
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "10px",
                  marginBottom: "14px",
                  background: `${color}20`,
                  border: `1px solid ${color}40`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color,
                }}
              >
                <Icon size={20} />
              </div>
              <h3
                style={{
                  fontSize: "15px",
                  fontWeight: 700,
                  color: "var(--text-primary)",
                  marginBottom: "8px",
                }}
              >
                {title}
              </h3>
              <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.65 }}>
                {desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Tech Stack */}
      <div>
        <h2
          style={{
            fontSize: "20px",
            fontWeight: 800,
            color: "var(--text-primary)",
            marginBottom: "16px",
          }}
        >
          Technology Stack
        </h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
          {TECH.map((t) => (
            <div
              key={t.name}
              style={{
                padding: "8px 16px",
                background: `${t.color}16`,
                border: `1px solid ${t.color}38`,
                borderRadius: "99px",
              }}
            >
              <span style={{ fontWeight: 700, fontSize: "13px", color: t.color }}>
                {t.name}
              </span>
              <span style={{ color: "var(--text-muted)", fontSize: "12px", marginLeft: "6px" }}>
                · {t.tag}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
