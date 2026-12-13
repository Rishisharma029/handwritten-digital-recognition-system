import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { clearHistory, deleteHistory, getHistory } from "../services/api";
import {
  clearLocalHistory,
  deleteLocalHistoryItem,
  loadLocalHistory,
  saveActiveResult,
} from "../utils/settings";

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
      alert("Unable to delete history item.");
    } finally {
      setDeleting(null);
    }
  };

  const handleClear = async () => {
    if (!confirm("Clear all OCR history?")) return;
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
    <div style={{ maxWidth: "1100px", margin: "12px auto", padding: "8px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <h1 style={{ fontSize: "28px", fontWeight: 700, marginBottom: "4px" }}>OCR History</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
            {items.length} saved recognition{items.length !== 1 ? "s" : ""}
          </p>
        </div>

        {items.length > 0 && (
          <button
            onClick={handleClear}
            style={{
              padding: "10px 16px",
              border: "none",
              borderRadius: "8px",
              background: "var(--danger)",
              color: "#fff",
              fontWeight: 600,
              fontSize: "14px",
            }}
          >
            Clear All
          </button>
        )}
      </div>

      {items.length > 0 && (
        <div style={{ marginBottom: "18px" }}>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by filename, engine, or text..."
            style={{
              width: "100%",
              padding: "10px 14px",
              borderRadius: "8px",
              border: "1px solid var(--border-strong)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              fontSize: "14px",
            }}
          />
        </div>
      )}

      {loading ? (
        <p style={{ color: "var(--text-muted)" }}>Loading history...</p>
      ) : filtered.length === 0 ? (
        <div className="classic-card" style={{ padding: "28px", textAlign: "center" }}>
          <p style={{ color: "var(--text-muted)" }}>
            {search ? "No matching records found." : "No OCR history yet."}
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: "14px" }}>
          {filtered.map((item) => {
            const isOpen = expanded === item.id;
            return (
              <div key={item.id} className="classic-card" style={{ padding: "20px" }}>
                <div
                  onClick={() => setExpanded(isOpen ? null : item.id)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "12px",
                    marginBottom: isOpen ? "12px" : "0",
                    cursor: "pointer",
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <h3 style={{ marginBottom: "4px", fontSize: "16px", fontWeight: 700 }}>
                      {item.filename || "Untitled"}
                    </h3>
                    <p style={{ color: "var(--text-muted)", fontSize: "13px" }}>
                      {item.created_at ? new Date(item.created_at).toLocaleString() : "—"} ·{" "}
                      {item.isLocal ? "Browser Storage" : "Server DB"}
                    </p>
                  </div>

                  <div style={{ textAlign: "right", fontSize: "14px" }}>
                    <p>
                      <strong>Confidence:</strong> {Number(item.confidence || 0).toFixed(1)}%
                    </p>
                    <p>
                      <strong>Engine:</strong> {item.engine}
                    </p>
                  </div>
                </div>

                {isOpen && (
                  <div style={{ borderTop: "1px solid var(--border)", paddingTop: "12px" }}>
                    <pre
                      style={{
                        marginBottom: "14px",
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                        fontSize: "13px",
                        lineHeight: 1.6,
                        background: "var(--bg-elevated)",
                        padding: "12px",
                        borderRadius: "8px",
                        border: "1px solid var(--border)",
                        maxHeight: "200px",
                        overflowY: "auto",
                      }}
                    >
                      {item.extracted_text || item.text || "(no text)"}
                    </pre>

                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      <button
                        onClick={() => openInspector(item)}
                        style={{
                          padding: "8px 14px",
                          border: "none",
                          borderRadius: "8px",
                          background: "var(--accent)",
                          color: "#fff",
                          fontWeight: 600,
                          fontSize: "13px",
                        }}
                      >
                        Open & Export
                      </button>

                      <button
                        onClick={() => handleDelete(item)}
                        disabled={deleting === item.id}
                        style={{
                          padding: "8px 14px",
                          border: "none",
                          borderRadius: "8px",
                          background: "var(--danger)",
                          color: "#fff",
                          fontWeight: 600,
                          fontSize: "13px",
                        }}
                      >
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
