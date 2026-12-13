import React, { useState } from "react";
import { Check, FileCode, FileJson, FileSpreadsheet, FileText, FileType } from "lucide-react";
import {
  exportToDocx,
  exportToJson,
  exportToMarkdown,
  exportToPDF,
  exportToTxt,
} from "../services/export";

const EXPORTS = [
  { key: "pdf", label: "PDF", Icon: FileText, fn: exportToPDF, color: "#f87171", needsBackend: true },
  { key: "docx", label: "DOCX", Icon: FileType, fn: exportToDocx, color: "#60a5fa", needsBackend: true },
  { key: "txt", label: "TXT", Icon: FileSpreadsheet, fn: exportToTxt, color: "#4ade80", needsBackend: false },
  { key: "md", label: "Markdown", Icon: FileCode, fn: exportToMarkdown, color: "#a78bfa", needsBackend: false },
  { key: "json", label: "JSON", Icon: FileJson, fn: exportToJson, color: "#fbbf24", needsBackend: false },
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
      setTimeout(() => setDone(null), 2000);
    } catch {
      setErrorMsg(
        exp.needsBackend && !backendOnline
          ? `${exp.label} export requires a connected FastAPI backend. TXT, Markdown, and JSON work directly in-browser!`
          : `Export to ${exp.label} failed. Check backend connection.`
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
          const IconComp = exp.Icon;
          return (
            <button
              key={exp.key}
              onClick={() => handle(exp)}
              disabled={!!active}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 18px",
                borderRadius: "10px",
                background: isDone ? "rgba(34,197,94,0.14)" : `${exp.color}14`,
                border: `1px solid ${isDone ? "rgba(34,197,94,0.35)" : `${exp.color}38`}`,
                color: isDone ? "#22c55e" : exp.color,
                fontWeight: 600,
                fontSize: "13px",
                cursor: active ? "not-allowed" : "pointer",
                opacity: active && !isLoading ? 0.55 : 1,
                transition: "all 0.2s",
              }}
            >
              {isLoading ? (
                <div
                  style={{
                    width: "14px",
                    height: "14px",
                    border: `2px solid ${exp.color}40`,
                    borderTop: `2px solid ${exp.color}`,
                    borderRadius: "50%",
                    animation: "spin 0.8s linear infinite",
                  }}
                />
              ) : isDone ? (
                <Check size={14} />
              ) : (
                <IconComp size={14} />
              )}
              {isDone ? "Saved!" : `Export ${exp.label}`}
            </button>
          );
        })}
      </div>
      {errorMsg && (
        <div
          style={{
            marginTop: "10px",
            fontSize: "12px",
            color: "#f59e0b",
            padding: "8px 12px",
            borderRadius: "8px",
            background: "rgba(245,158,11,0.1)",
            border: "1px solid rgba(245,158,11,0.25)",
          }}
        >
          {errorMsg}
        </div>
      )}
    </div>
  );
}
