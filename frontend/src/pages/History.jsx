import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, ExternalLink, History as HistoryIcon, Search, Trash2 } from "lucide-react";
import { clearHistory, deleteHistory, getHistory } from "../services/api";
import {
  clearLocalHistory,
  deleteLocalHistoryItem,
  loadLocalHistory,
  saveActiveResult,
} from "../utils/settings";

const ENGINE_COLORS = {
  TrOCR: "#818cf8",
  "TrOCR Large": "#a78bfa",
  EasyOCR: "#34d399",
  Tesseract: "#fbbf24",
  PaddleOCR: "#f472b6",
  "Browser OCR (WASM)": "#22c55e",
};

function ConfBadge({ conf }) {
  const v = Math.max(0, Math.min(100, Number(conf) || 0));
  const color = v >= 90 ? "#22c55e" : v >= 75 ? "#f59e0b" : "#f43f5e";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
      <div
        style={{
          height: "5px",
          background: "var(--bg-elevated)",
          borderRadius: "99px",
          overflow: "hidden",
          width: "70px",
        }}
      >
        <div style={{ height: "100%", width: `${v}%`, background: color, borderRadius: "99px" }} />
      </div>
      <span style={{ fontSize: "12px", fontWeight: 700, color, minWidth: "36px", textAlign: "right" }}>
        {v.toFixed(0)}%
      </span>
    </div>
  );
}

export default function History() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(null);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const localItems = loadLocalHistory();
    try {
      const r = await getHistory();
      const serverItems = (r.data || []).map((x) => ({ ...x, isLocal: false }));
      const merged = [...serverItems, ...localItems].sort(
        (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
      );
      setItems(merged);
    } catch {
      setItems(localItems);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleDelete = async (item) => {
    setDeleting(item.id);
    try {
      if (item.isLocal || String(item.id).startsWith("local-")) {
        deleteLocalHistoryItem(item.id);
      } else {
        await deleteHistory(item.id);
      }
      await loadAll();
    } catch {
      alert("Failed to delete history entry.");
    } finally {
      setDeleting(null);
    }
  };

  const handleClear = async () => {
    if (!confirm("Clear all saved OCR history?")) return;
    clearLocalHistory();
    try {
      await clearHistory();
    } catch {
      // ignore if backend offline
    }
    await loadAll();
  };

  const openInspector = (item) => {
    saveActiveResult(item);
    navigate(`/results?id=${encodeURIComponent(item.id)}`, { state: { result: item } });
  };

  const filtered = items.filter((i) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      i.filename?.toLowerCase().includes(q) ||
      i.engine?.toLowerCase().includes(q) ||
      (i.extracted_text || i.text || "").toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ maxWidth: "1000px", margin: "0 auto", padding: "24px", animation: "fadeIn 0.4s ease both" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "24px",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <h1 style={{ fontSize: "28px", fontWeight: 800, color: "var(--text-primary)", marginBottom: "4px" }}>
            OCR History
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
            {items.length} recognition{items.length !== 1 ? "s" : ""} saved
          </p>
        </div>

        {items.length > 0 && (
          <button
            onClick={handleClear}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 16px",
              borderRadius: "9px",
              background: "rgba(244,63,94,0.12)",
              border: "1px solid rgba(244,63,94,0.28)",
              color: "#f87171",
              fontWeight: 600,
              fontSize: "13px",
            }}
          >
            <Trash2 size={14} /> Clear All
          </button>
        )}
      </div>

      {items.length > 0 && (
        <div style={{ position: "relative", marginBottom: "18px" }}>
          <Search
            size={16}
            style={{
              position: "absolute",
              left: "14px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--text-muted)",
            }}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by filename, engine, or recognized text..."
            style={{
              width: "100%",
              padding: "11px 14px 11px 40px",
              background: "var(--bg-input)",
              border: "1px solid var(--border)",
              borderRadius: "12px",
              color: "var(--text-primary)",
              fontSize: "14px",
              outline: "none",
            }}
          />
        </div>
      )}

      {loading ? (
        <div style={{ display: "grid", gap: "10px" }}>
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton" style={{ height: "84px", borderRadius: "14px" }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card" style={{ textAlign: "center", padding: "56px 32px" }}>
          <HistoryIcon size={40} color="var(--text-muted)" style={{ marginBottom: "12px" }} />
          <h3 style={{ color: "var(--text-primary)", marginBottom: "6px" }}>
            {search ? "No matching records" : "No OCR history yet"}
          </h3>
          <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
            {search ? "Try a different keyword" : "Run OCR on a document to see it saved here."}
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: "10px" }}>
          {filtered.map((item) => {
            const isOpen = expanded === item.id;
            const engColor = ENGINE_COLORS[item.engine] || "#818cf8";
            return (
              <div key={item.id} className="glass-card" style={{ overflow: "hidden" }}>
                <div
                  onClick={() => setExpanded(isOpen ? null : item.id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    padding: "14px 18px",
                    cursor: "pointer",
                    flexWrap: "wrap",
                  }}
                >
                  <div
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "10px",
                      flexShrink: 0,
                      background: `${engColor}20`,
                      border: `1px solid ${engColor}40`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "11px",
                      fontWeight: 800,
                      color: engColor,
                    }}
                  >
                    {(item.engine || "?").slice(0, 2).toUpperCase()}
                  </div>

                  <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: "14px",
                        color: "var(--text-primary)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.filename || "Untitled"}
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                      {item.created_at ? new Date(item.created_at).toLocaleString() : "—"} ·{" "}
                      {item.isLocal ? "Browser Storage" : "Server DB"}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <ConfBadge conf={item.confidence || 0} />
                    <span
                      style={{
                        padding: "3px 10px",
                        borderRadius: "99px",
                        fontSize: "11px",
                        fontWeight: 600,
                        background: `${engColor}1a`,
                        color: engColor,
                        border: `1px solid ${engColor}38`,
                      }}
                    >
                      {item.engine}
                    </span>
                    <ChevronRight
                      size={16}
                      color="var(--text-muted)"
                      style={{
                        transform: isOpen ? "rotate(90deg)" : "none",
                        transition: "transform 0.2s",
                      }}
                    />
                  </div>
                </div>

                {isOpen && (
                  <div
                    style={{
                      borderTop: "1px solid var(--border)",
                      padding: "16px 18px",
                      animation: "slideDown 0.2s ease both",
                    }}
                  >
                    <pre
                      style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: "13px",
                        lineHeight: 1.7,
                        color: "var(--text-secondary)",
                        maxHeight: "170px",
                        overflow: "auto",
                        marginBottom: "14px",
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      }}
                    >
                      {item.extracted_text || item.text || "(no text)"}
                    </pre>

                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      <button
                        onClick={() => openInspector(item)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "7px 14px",
                          borderRadius: "8px",
                          fontSize: "13px",
                          fontWeight: 600,
                          background: "rgba(99,102,241,0.16)",
                          border: "1px solid rgba(99,102,241,0.3)",
                          color: "var(--accent-light)",
                        }}
                      >
                        <ExternalLink size={14} /> Open & Export
                      </button>

                      <button
                        onClick={() => handleDelete(item)}
                        disabled={deleting === item.id}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "7px 14px",
                          borderRadius: "8px",
                          fontSize: "13px",
                          fontWeight: 600,
                          background: "rgba(244,63,94,0.12)",
                          border: "1px solid rgba(244,63,94,0.28)",
                          color: "#f87171",
                        }}
                      >
                        <Trash2 size={14} />
                        {deleting === item.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
