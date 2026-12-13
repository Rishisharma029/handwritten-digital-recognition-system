import React, { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  Check,
  Copy,
  Edit3,
  GitCompare,
  Layers,
  Plus,
  Save,
  Upload as UploadIcon,
} from "lucide-react";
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
  const [activeTab, setActiveTab] = useState("edit"); // "edit" | "compare" | "lines"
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

  // Load directly by ?id= if navigated from URL or refresh on history item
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
        className="glass-card"
        style={{
          maxWidth: "560px",
          margin: "72px auto",
          padding: "48px 36px",
          textAlign: "center",
          animation: "bounce-in 0.45s ease both",
        }}
      >
        <h2 style={{ fontSize: "22px", fontWeight: 700, color: "var(--text-primary)", marginBottom: "10px" }}>
          No Active Recognition Result
        </h2>
        <p style={{ color: "var(--text-secondary)", lineHeight: 1.7, marginBottom: "28px", fontSize: "14px" }}>
          Upload a handwritten image, PDF, or try one of the built-in sample notes to inspect extracted text here.
        </p>
        <Link
          to="/upload"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "13px 26px",
            background: "linear-gradient(135deg, var(--accent), #4f46e5)",
            color: "#fff",
            borderRadius: "12px",
            fontWeight: 700,
            fontSize: "14px",
            boxShadow: "0 6px 20px var(--accent-glow)",
          }}
        >
          <UploadIcon size={16} /> Upload an Image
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
      alert("Unable to copy to clipboard.");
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
        setSaveMessage("Saved to browser history!");
      } else if (activeResult.id && backendOnline) {
        await updateHistory(activeResult.id, editedText);
        setSaveMessage("Saved changes to database!");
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
    { label: "Engine", value: engine },
    { label: "Language", value: language },
    { label: "Time", value: `${processingTime}s` },
    { label: "Pages", value: pageCount },
    { label: "Words", value: editedText.split(/\s+/).filter(Boolean).length.toLocaleString() },
    { label: "Lines", value: editedText.split("\n").filter(Boolean).length.toLocaleString() },
  ];

  return (
    <div style={{ maxWidth: "1140px", margin: "0 auto", padding: "24px", animation: "fadeIn 0.4s ease both" }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "22px",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <h1 style={{ fontSize: "28px", fontWeight: 800, color: "var(--text-primary)", marginBottom: "4px" }}>
            OCR Results
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: "13px" }}>
            {filename}
            {activeResult.model_variant ? ` · ${activeResult.model_variant}` : ""}
          </p>
        </div>

        <Link
          to="/upload"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "10px 18px",
            background: "var(--bg-glass)",
            border: "1px solid var(--border)",
            color: "var(--text-secondary)",
            borderRadius: "10px",
            fontWeight: 600,
            fontSize: "13px",
          }}
        >
          <Plus size={15} /> New Scan
        </Link>
      </div>

      {/* Batch Tabs */}
      {batchResults.length > 1 && (
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "18px" }}>
          {batchResults.map((b, i) => (
            <button
              key={`${b.filename}-${i}`}
              onClick={() => setSelectedIdx(i)}
              style={{
                padding: "7px 14px",
                borderRadius: "9px",
                fontSize: "12px",
                fontWeight: 600,
                background: i === selectedIdx ? "rgba(99,102,241,0.18)" : "var(--bg-glass)",
                border:
                  i === selectedIdx ? "1px solid rgba(99,102,241,0.4)" : "1px solid var(--border)",
                color: i === selectedIdx ? "var(--accent-light)" : "var(--text-secondary)",
              }}
            >
              {i + 1}. {b.filename}
            </button>
          ))}
        </div>
      )}

      {/* Stats */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: "10px",
          marginBottom: "20px",
        }}
      >
        {stats.map((s) => (
          <div key={s.label} className="glass-card" style={{ padding: "14px 16px" }}>
            <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "4px" }}>
              {s.label}
            </div>
            <div
              style={{
                fontSize: "17px",
                fontWeight: 800,
                color: "var(--text-primary)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {s.value}
            </div>
          </div>
        ))}
      </div>

      <div style={{ marginBottom: "20px" }}>
        <ConfidenceMeter confidence={confidence} threshold={threshold} />
      </div>

      {/* Split View: Annotated Image <-> Text Workspace */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
          gap: "18px",
          marginBottom: "22px",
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

        {/* Workspace Card */}
        <div
          className="glass-card"
          style={{ overflow: "hidden", display: "flex", flexDirection: "column" }}
        >
          {/* Tabs + Actions */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "10px 14px",
              borderBottom: "1px solid var(--border)",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", gap: "6px" }}>
              {[
                { id: "edit", label: "Edit Text", Icon: Edit3 },
                { id: "compare", label: "Raw vs Cleaned", Icon: GitCompare },
                { id: "lines", label: `Lines (${lines.length})`, Icon: Layers },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "6px 11px",
                    borderRadius: "8px",
                    fontSize: "12px",
                    fontWeight: 600,
                    background: activeTab === id ? "rgba(99,102,241,0.18)" : "transparent",
                    color: activeTab === id ? "var(--accent-light)" : "var(--text-secondary)",
                    border:
                      activeTab === id
                        ? "1px solid rgba(99,102,241,0.3)"
                        : "1px solid transparent",
                  }}
                >
                  <Icon size={13} /> {label}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: "6px" }}>
              <button
                onClick={handleSaveEdit}
                disabled={saving}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "6px 12px",
                  borderRadius: "8px",
                  fontSize: "12px",
                  fontWeight: 600,
                  background: "rgba(20,184,166,0.14)",
                  border: "1px solid rgba(20,184,166,0.3)",
                  color: "var(--teal-light)",
                }}
              >
                <Save size={13} /> {saving ? "Saving..." : "Save"}
              </button>

              <button
                onClick={copyText}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "6px 12px",
                  borderRadius: "8px",
                  fontSize: "12px",
                  fontWeight: 600,
                  background: copied ? "rgba(34,197,94,0.16)" : "var(--bg-elevated)",
                  border: "1px solid var(--border)",
                  color: copied ? "#22c55e" : "var(--text-secondary)",
                }}
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>
          </div>

          {saveMessage && (
            <div
              style={{
                padding: "6px 14px",
                fontSize: "12px",
                color: "#22c55e",
                background: "rgba(34,197,94,0.08)",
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
                padding: "18px 20px",
                background: "transparent",
                border: "none",
                outline: "none",
                resize: "vertical",
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: "13.5px",
                lineHeight: 1.75,
                color: "var(--text-primary)",
              }}
            />
          )}

          {activeTab === "compare" && (
            <div style={{ padding: "16px", display: "grid", gap: "14px", maxHeight: "380px", overflowY: "auto" }}>
              <div>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", marginBottom: "6px" }}>
                  RAW MODEL OUTPUT
                </div>
                <pre
                  style={{
                    padding: "12px",
                    borderRadius: "10px",
                    background: "var(--bg-elevated)",
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "12.5px",
                    lineHeight: 1.65,
                    color: "var(--text-secondary)",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {rawText}
                </pre>
              </div>
              <div>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--teal)", marginBottom: "6px" }}>
                  ENHANCED / EDITED OUTPUT
                </div>
                <pre
                  style={{
                    padding: "12px",
                    borderRadius: "10px",
                    background: "var(--bg-elevated)",
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "12.5px",
                    lineHeight: 1.65,
                    color: "var(--text-primary)",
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
                  Line-level bounding metadata was not returned by this engine.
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
                        borderRadius: "10px",
                        cursor: "pointer",
                        background: isSel ? "rgba(20,184,166,0.12)" : "var(--bg-elevated)",
                        border: `1px solid ${isSel ? "rgba(20,184,166,0.4)" : "var(--border)"}`,
                      }}
                    >
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          color: "var(--accent-light)",
                          minWidth: "26px",
                        }}
                      >
                        #{num}
                      </span>
                      <span
                        style={{
                          flex: 1,
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: "12.5px",
                          color: "var(--text-primary)",
                        }}
                      >
                        {ln.text}
                      </span>
                      {ln.confidence !== undefined && (
                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: 700,
                            color: ln.confidence >= threshold ? "#22c55e" : "#f59e0b",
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

      <ExportButton exportData={exportData} backendOnline={backendOnline} />
    </div>
  );
}
