import React, { useState } from "react";
import {
  exportToDocx,
  exportToJson,
  exportToMarkdown,
  exportToPDF,
  exportToTxt,
} from "../services/export";

const EXPORTS = [
  { key: "pdf", label: "Export PDF", fn: exportToPDF, needsBackend: true },
  { key: "docx", label: "Export DOCX", fn: exportToDocx, needsBackend: true },
  { key: "txt", label: "Export TXT", fn: exportToTxt, needsBackend: false },
  { key: "md", label: "Export Markdown", fn: exportToMarkdown, needsBackend: false },
  { key: "json", label: "Export JSON", fn: exportToJson, needsBackend: false },
];

export default function ExportButton({ exportData, backendOnline = true }) {
  const [active, setActive] = useState(null);
  const [done, setDone] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const handle = async (exp) => {
    if (active) return;
    setErrorMsg("");
    setActive(exp.key);
    try {
      const stem = (exportData.filename || "ocr_result").replace(/\.[^.]+$/, "");
      await exp.fn(exportData, `${stem}.${exp.key}`);
      setDone(exp.key);
      setTimeout(() => setDone(null), 1800);
    } catch {
      setErrorMsg(
        exp.needsBackend && !backendOnline
          ? `${exp.key.toUpperCase()} export requires the backend server. TXT, Markdown, and JSON work offline in-browser.`
          : `Export to ${exp.key.toUpperCase()} failed.`
      );
    } finally {
      setActive(null);
    }
  };

  return (
    <div>
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        {EXPORTS.map((exp) => {
          const isLoading = active === exp.key;
          const isDone = done === exp.key;
          return (
            <button
              key={exp.key}
              onClick={() => handle(exp)}
              disabled={!!active}
              style={{
                padding: "10px 18px",
                background: active ? "#94a3b8" : isDone ? "#059669" : "var(--success)",
                color: "#ffffff",
                border: "none",
                borderRadius: "8px",
                cursor: active ? "not-allowed" : "pointer",
                fontSize: "14px",
                fontWeight: 600,
              }}
            >
              {isLoading ? "Exporting..." : isDone ? "Saved" : exp.label}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div
          style={{
            marginTop: "10px",
            fontSize: "13px",
            color: "var(--warning)",
            background: "var(--bg-elevated)",
            border: "1px solid var(--border)",
            borderRadius: "8px",
            padding: "8px 12px",
          }}
        >
          {errorMsg}
        </div>
      )}
    </div>
  );
}
