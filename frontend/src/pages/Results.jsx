import React, { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import BoundingBoxOverlay from "../components/BoundingBoxOverlay";
import ConfidenceMeter from "../components/ConfidenceMeter";
import ExportButton from "../components/ExportButton";
import { getHistoryById, health, updateHistory } from "../services/api";
import { prepareExportData } from "../services/export";
import {
  loadActiveResult,
  loadLocalHistory,
  loadSettings,
  saveActiveResult,
  updateLocalHistoryItem,
} from "../utils/settings";

export default function Results() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const threshold = loadSettings().confidenceThreshold || 75;

  const [batchResults, setBatchResults] = useState(() => {
    const state = location.state;
    if (state?.batchResults?.length) return state.batchResults;
    if (state?.result) return [state.result];
    const cached = loadActiveResult();
    if (cached?.batchResults?.length) return cached.batchResults;
    return cached ? [cached] : [];
  });

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [editedText, setEditedText] = useState("");
  const [activeTab, setActiveTab] = useState("edit");
  const [activeLine, setActiveLine] = useState(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [backendOnline, setBackendOnline] = useState(false);

  const activeResult = batchResults[selectedIdx] || null;

  useEffect(() => {
    health()
      .then(() => setBackendOnline(true))
      .catch(() => setBackendOnline(false));
  }, []);

  useEffect(() => {
    const idParam = searchParams.get("id");
    if (!idParam || location.state?.result) return;

    if (idParam.startsWith("local-")) {
      const found = loadLocalHistory().find((x) => x.id === idParam);
      if (found) setBatchResults([found]);
    } else {
      getHistoryById(idParam)
        .then((res) => {
          if (res.data) setBatchResults([res.data]);
        })
        .catch(() => {});
    }
  }, [searchParams, location.state]);

  useEffect(() => {
    if (activeResult) {
      setEditedText(activeResult.extracted_text ?? activeResult.text ?? "");
      setActiveLine(null);
    }
  }, [activeResult]);

  if (!activeResult) {
    return (
      <div
        className="classic-card"
        style={{
          maxWidth: "540px",
          margin: "60px auto",
          padding: "40px 32px",
          textAlign: "center",
        }}
      >
        <h2 style={{ fontSize: "22px", fontWeight: 700, marginBottom: "10px" }}>No Results Yet</h2>
        <p style={{ color: "var(--text-secondary)", marginBottom: "24px", fontSize: "14px" }}>
          Upload a handwritten image, PDF, or sample note to view extracted text here.
        </p>
        <Link
          to="/upload"
          style={{
            display: "inline-block",
            padding: "11px 22px",
            background: "var(--accent)",
            color: "#ffffff",
            borderRadius: "8px",
            fontWeight: 600,
            fontSize: "14px",
          }}
        >
          Upload an Image
        </Link>
      </div>
    );
  }

  const rawText = activeResult.raw_text || activeResult.extracted_text || activeResult.text || "";
  const confidence = Number(activeResult.confidence || 0);
  const engine = activeResult.engine || "Unknown";
  const processingTime = Number(activeResult.processing_time || 0);
  const language = activeResult.language || "English";
  const filename = activeResult.filename || "ocr_result";
  const pageCount = activeResult.page_count || 1;
  const lines = activeResult.lines || activeResult.boxes || [];

  const exportData = prepareExportData(
    { ...activeResult, extracted_text: editedText, text: editedText },
    filename
  );

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(editedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      alert("Unable to copy text.");
    }
  };

  const handleSaveEdit = async () => {
    setSaving(true);
    setSaveMessage("");
    try {
      const updatedList = batchResults.map((item, idx) =>
        idx === selectedIdx ? { ...item, extracted_text: editedText, text: editedText } : item
      );
      setBatchResults(updatedList);
      saveActiveResult({ ...updatedList[selectedIdx], batchResults: updatedList });

      if (activeResult.isLocal || String(activeResult.id || "").startsWith("local-")) {
        updateLocalHistoryItem(activeResult.id, editedText);
        setSaveMessage("Saved to browser history.");
      } else if (activeResult.id && backendOnline) {
        await updateHistory(activeResult.id, editedText);
        setSaveMessage("Saved changes to database.");
      } else {
        setSaveMessage("Saved locally for export.");
      }
      setTimeout(() => setSaveMessage(""), 2400);
    } catch {
      setSaveMessage("Failed to save changes.");
    } finally {
      setSaving(false);
    }
  };

  const stats = [
    { label: "OCR Engine", value: engine },
    { label: "Language", value: language },
    { label: "Processing Time", value: `${processingTime} sec` },
    { label: "Pages", value: pageCount },
    { label: "Words", value: editedText.split(/\s+/).filter(Boolean).length.toLocaleString() },
    { label: "Characters", value: editedText.length.toLocaleString() },
  ];

  return (
    <div style={{ maxWidth: "1140px", margin: "12px auto", padding: "8px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ fontSize: "28px", fontWeight: 700, marginBottom: "4px" }}>OCR Results</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
            {filename}
            {activeResult.model_variant ? ` (${activeResult.model_variant})` : ""}
          </p>
        </div>

        <Link
          to="/upload"
          style={{
            padding: "10px 18px",
            background: "var(--accent)",
            color: "#ffffff",
            borderRadius: "8px",
            fontWeight: 600,
            fontSize: "14px",
          }}
        >
          Recognize Another
        </Link>
      </div>

      {/* Batch Tabs */}
      {batchResults.length > 1 && (
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "16px" }}>
          {batchResults.map((b, i) => (
            <button
              key={`${b.filename}-${i}`}
              onClick={() => setSelectedIdx(i)}
              style={{
                padding: "7px 14px",
                borderRadius: "8px",
                fontSize: "13px",
                fontWeight: 600,
                background: i === selectedIdx ? "var(--accent)" : "var(--bg-surface)",
                border: "1px solid var(--border-strong)",
                color: i === selectedIdx ? "#fff" : "var(--text-primary)",
              }}
            >
              {i + 1}. {b.filename}
            </button>
          ))}
        </div>
      )}

      {/* Classic InfoCards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: "12px",
          marginBottom: "18px",
        }}
      >
        {stats.map((s) => (
          <div
            key={s.label}
            style={{
              background: "var(--bg-surface)",
              padding: "14px",
              borderRadius: "10px",
              textAlign: "center",
              border: "1px solid var(--border)",
              boxShadow: "var(--shadow-sm)",
            }}
          >
            <div style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px" }}>
              {s.label}
            </div>
            <div style={{ fontWeight: 700, fontSize: "16px", color: "var(--text-primary)" }}>
              {s.value}
            </div>
          </div>
        ))}
      </div>

      <div style={{ marginBottom: "18px" }}>
        <ConfidenceMeter confidence={confidence} threshold={threshold} />
      </div>

      {/* Side-by-Side Image Overlay + Text Workspace */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
          gap: "18px",
          marginBottom: "20px",
          alignItems: "start",
        }}
      >
        <BoundingBoxOverlay
          imageUrl={activeResult.previewUrl}
          boxes={activeResult.boxes || lines}
          activeLine={activeLine}
          onSelectLine={(num) => {
            setActiveLine(num);
            setActiveTab("lines");
          }}
        />

        <div className="classic-card" style={{ overflow: "hidden" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "10px 14px",
              borderBottom: "1px solid var(--border)",
              background: "var(--bg-elevated)",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", gap: "6px" }}>
              {[
                { id: "edit", label: "Edit Text" },
                { id: "compare", label: "Raw vs Cleaned" },
                { id: "lines", label: `Lines (${lines.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "6px",
                    fontSize: "13px",
                    fontWeight: 600,
                    border: "1px solid var(--border)",
                    background: activeTab === tab.id ? "var(--accent)" : "var(--bg-surface)",
                    color: activeTab === tab.id ? "#fff" : "var(--text-primary)",
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: "8px" }}>
              <button
                onClick={handleSaveEdit}
                disabled={saving}
                style={{
                  padding: "6px 12px",
                  borderRadius: "6px",
                  border: "none",
                  background: "var(--success)",
                  color: "#fff",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                {saving ? "Saving..." : "Save"}
              </button>

              <button
                onClick={copyText}
                style={{
                  padding: "6px 12px",
                  borderRadius: "6px",
                  border: "none",
                  background: "var(--accent)",
                  color: "#fff",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                {copied ? "Copied!" : "Copy Text"}
              </button>
            </div>
          </div>

          {saveMessage && (
            <div
              style={{
                padding: "7px 14px",
                fontSize: "12px",
                color: "#065f46",
                background: "#ecfdf5",
                borderBottom: "1px solid var(--border)",
              }}
            >
              {saveMessage}
            </div>
          )}

          {activeTab === "edit" && (
            <textarea
              value={editedText}
              onChange={(e) => setEditedText(e.target.value)}
              style={{
                width: "100%",
                minHeight: "340px",
                padding: "16px",
                background: "var(--bg-surface)",
                color: "var(--text-primary)",
                border: "none",
                outline: "none",
                resize: "vertical",
                fontSize: "14px",
                lineHeight: 1.65,
                fontFamily: "'Courier New', Courier, monospace",
              }}
            />
          )}

          {activeTab === "compare" && (
            <div style={{ padding: "16px", display: "grid", gap: "14px", maxHeight: "380px", overflowY: "auto" }}>
              <div>
                <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-muted)", marginBottom: "6px" }}>
                  Raw Model Output
                </div>
                <pre
                  style={{
                    padding: "12px",
                    borderRadius: "8px",
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border)",
                    fontSize: "13px",
                    lineHeight: 1.6,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {rawText}
                </pre>
              </div>
              <div>
                <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--accent)", marginBottom: "6px" }}>
                  Enhanced / Edited Output
                </div>
                <pre
                  style={{
                    padding: "12px",
                    borderRadius: "8px",
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border)",
                    fontSize: "13px",
                    lineHeight: 1.6,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {editedText}
                </pre>
              </div>
            </div>
          )}

          {activeTab === "lines" && (
            <div style={{ padding: "12px", display: "grid", gap: "8px", maxHeight: "380px", overflowY: "auto" }}>
              {lines.length === 0 ? (
                <div style={{ padding: "24px", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>
                  Line-level bounding boxes were not returned by this engine.
                </div>
              ) : (
                lines.map((ln, i) => {
                  const num = ln.line_number || i + 1;
                  const isSel = activeLine === num;
                  return (
                    <div
                      key={`${num}-${i}`}
                      onMouseEnter={() => setActiveLine(num)}
                      onClick={() => setActiveLine(num)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        padding: "9px 12px",
                        borderRadius: "8px",
                        cursor: "pointer",
                        background: isSel ? "var(--accent-soft)" : "var(--bg-elevated)",
                        border: `1px solid ${isSel ? "var(--accent)" : "var(--border)"}`,
                      }}
                    >
                      <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--accent)", minWidth: "28px" }}>
                        #{num}
                      </span>
                      <span style={{ flex: 1, fontSize: "13px", fontFamily: "monospace" }}>{ln.text}</span>
                      {ln.confidence !== undefined && (
                        <span
                          style={{
                            fontSize: "12px",
                            fontWeight: 700,
                            color: ln.confidence >= threshold ? "#16a34a" : "#d97706",
                          }}
                        >
                          {Number(ln.confidence).toFixed(0)}%
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      <div className="classic-card" style={{ padding: "18px 20px" }}>
        <div style={{ fontWeight: 700, fontSize: "14px", marginBottom: "12px" }}>Export Result</div>
        <ExportButton exportData={exportData} backendOnline={backendOnline} />
      </div>
    </div>
  );
}
