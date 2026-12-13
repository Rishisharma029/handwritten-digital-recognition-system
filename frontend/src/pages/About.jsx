import React from "react";

export default function About() {
  return (
    <div style={{ maxWidth: "920px", margin: "12px auto", padding: "8px" }}>
      <div className="classic-card" style={{ padding: "36px", borderRadius: "14px" }}>
        <h1 style={{ fontSize: "30px", fontWeight: 700, textAlign: "center", marginBottom: "28px" }}>
          About Handwritten Digital Recognition System
        </h1>

        <section style={{ marginBottom: "28px", paddingBottom: "22px", borderBottom: "1px solid var(--border)" }}>
          <h2 style={{ color: "var(--accent)", fontSize: "20px", marginBottom: "10px" }}>
            Project Overview
          </h2>
          <p style={{ color: "var(--text-secondary)", lineHeight: 1.75 }}>
            The Handwritten Digital Recognition System (HDRS v2.0) converts handwritten notes, camera photos,
            printed scans, and multi-page PDFs into editable, searchable digital text using Vision Transformers,
            adaptive computer vision preprocessing, and an offline WebAssembly browser engine.
          </p>
        </section>

        <section style={{ marginBottom: "28px", paddingBottom: "22px", borderBottom: "1px solid var(--border)" }}>
          <h2 style={{ color: "var(--accent)", fontSize: "20px", marginBottom: "10px" }}>
            Key Capabilities
          </h2>
          <ul style={{ color: "var(--text-secondary)", marginLeft: "20px", lineHeight: 1.85 }}>
            <li>Batched Microsoft TrOCR (Base &amp; Large) with beam search and token-probability confidence</li>
            <li>Adaptive vertical center-density line segmentation plus horizontal ink-projection fallback</li>
            <li>EXIF auto-orientation, shadow removal, dark-ink deskewing, and multi-page PDF support</li>
            <li>Multi-engine backend (TrOCR, EasyOCR, PaddleOCR, Tesseract, optional Gemini/OpenAI Vision LLM)</li>
            <li>Client-side Tesseract.js WebAssembly fallback so static GitHub Pages runs OCR with no server</li>
            <li>Interactive line bounding-box overlay, inline text editing, history search, and 5 export formats</li>
          </ul>
        </section>

        <section style={{ marginBottom: "28px", paddingBottom: "22px", borderBottom: "1px solid var(--border)" }}>
          <h2 style={{ color: "var(--accent)", fontSize: "20px", marginBottom: "14px" }}>
            Technology Stack
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "24px" }}>
            <div>
              <h3 style={{ fontSize: "16px", marginBottom: "8px" }}>Backend</h3>
              <ul style={{ color: "var(--text-secondary)", marginLeft: "18px", lineHeight: 1.75 }}>
                <li>FastAPI &amp; Uvicorn</li>
                <li>PyTorch &amp; Hugging Face Transformers</li>
                <li>OpenCV, Pillow &amp; PyMuPDF</li>
                <li>SQLAlchemy (SQLite / PostgreSQL)</li>
                <li>ReportLab &amp; python-docx</li>
              </ul>
            </div>
            <div>
              <h3 style={{ fontSize: "16px", marginBottom: "8px" }}>Frontend</h3>
              <ul style={{ color: "var(--text-secondary)", marginLeft: "18px", lineHeight: 1.75 }}>
                <li>React 18 &amp; React Router</li>
                <li>Vite 7</li>
                <li>Axios</li>
                <li>Tesseract.js (WASM Fallback)</li>
              </ul>
            </div>
          </div>
        </section>

        <section style={{ marginBottom: "28px", paddingBottom: "22px", borderBottom: "1px solid var(--border)" }}>
          <h2 style={{ color: "var(--accent)", fontSize: "20px", marginBottom: "10px" }}>
            Model Information
          </h2>
          <div
            style={{
              background: "var(--bg-elevated)",
              padding: "18px",
              borderRadius: "8px",
              borderLeft: "4px solid var(--accent)",
              color: "var(--text-secondary)",
              lineHeight: 1.7,
              fontSize: "14px",
            }}
          >
            <p>
              <strong>Primary Models:</strong> microsoft/trocr-base-handwritten &amp; microsoft/trocr-large-handwritten
            </p>
            <p>
              <strong>Architecture:</strong> Vision Encoder-Decoder with CRAFT / Projection Line Segmentation
            </p>
            <p>
              <strong>Input Formats:</strong> JPG, JPEG, PNG, BMP, TIFF, WEBP, and Multi-Page PDFs (up to 25 MB)
            </p>
            <p>
              <strong>Output Formats:</strong> PDF, DOCX, Markdown (.md), TXT, and JSON
            </p>
          </div>
        </section>

        <footer style={{ textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>
          © 2026 Rishi Sharma · Handwritten Digital Recognition System · MIT License
        </footer>
      </div>
    </div>
  );
}
