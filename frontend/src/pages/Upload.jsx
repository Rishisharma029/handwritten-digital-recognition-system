import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Camera,
  CheckCircle2,
  Clipboard,
  Cpu,
  FileText,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload as UploadIcon,
  WifiOff,
} from "lucide-react";
import CameraModal from "../components/CameraModal";
import { getCapabilities, health, recognizeDocument } from "../services/api";
import { recognizeInBrowser } from "../services/browserOcr";
import { SAMPLE_NOTES, createSampleNoteFile } from "../utils/sampleNotes";
import {
  loadSettings,
  loadVisionApiKey,
  saveActiveResult,
  saveLocalHistoryItem,
  saveSettings,
} from "../utils/settings";

const ENGINES = [
  { value: "TrOCR", label: "TrOCR Base", tag: "Cursive Handwriting", color: "#6366f1", localWasm: false },
  { value: "trocr-large", label: "TrOCR Large", tag: "Max Local Accuracy", color: "#8b5cf6", localWasm: false },
  { value: "EasyOCR", label: "EasyOCR", tag: "Multilingual & Scene", color: "#14b8a6", localWasm: false },
  { value: "PaddleOCR", label: "PaddleOCR", tag: "Structured Docs", color: "#ec4899", localWasm: false },
  { value: "Tesseract", label: "Tesseract", tag: "Fast Printed Scans", color: "#f59e0b", localWasm: false },
  { value: "vision_llm", label: "Vision LLM", tag: "Gemini / OpenAI Key", color: "#0ea5e9", localWasm: false },
  { value: "BrowserOCR", label: "Browser OCR", tag: "Offline WASM (No Server)", color: "#22c55e", localWasm: true },
];

const FORMATS = ["JPG", "JPEG", "PNG", "BMP", "TIFF", "WEBP", "PDF"];

function fileToDataUrl(file) {
  return new Promise((resolve) => {
    if (!file || !file.type?.startsWith("image/") || file.size > 2 * 1024 * 1024) {
      resolve(file && file.type?.startsWith("image/") ? URL.createObjectURL(file) : "");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => resolve(URL.createObjectURL(file));
    reader.readAsDataURL(file);
  });
}

export default function Upload() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [queue, setQueue] = useState([]); // [{ file, previewUrl, id }]
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusNote, setStatusNote] = useState("");
  const [dragging, setDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [backendInfo, setBackendInfo] = useState({ status: "checking", gpu: false, engines: [] });
  const [settings, setSettings] = useState(() => loadSettings());
  const [engine, setEngine] = useState(() => loadSettings().engine || "TrOCR");
  const [errorBanner, setErrorBanner] = useState("");

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([health(), getCapabilities()]).then(([hRes, capRes]) => {
      if (!mounted) return;
      if (hRes.status === "fulfilled") {
        const cap = capRes.status === "fulfilled" ? capRes.value.data : {};
        setBackendInfo({
          status: "ok",
          gpu: Boolean(hRes.value.data?.gpu_available || cap?.gpu_available),
          engines: cap?.engines || [],
        });
      } else {
        setBackendInfo({ status: "down", gpu: false, engines: [] });
        setEngine("BrowserOCR");
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const addFiles = useCallback(async (fileList) => {
    setErrorBanner("");
    const files = Array.from(fileList || []).filter(Boolean);
    if (!files.length) return;
    const items = await Promise.all(
      files.map(async (f) => ({
        id: `${f.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file: f,
        previewUrl: await fileToDataUrl(f),
      }))
    );
    setQueue((prev) => [...prev, ...items]);
  }, []);

  // Support Ctrl+V clipboard image paste anywhere on the Upload page
  useEffect(() => {
    const onPaste = (e) => {
      const items = e.clipboardData?.items || [];
      const pasted = [];
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            pasted.push(
              new File([blob], `clipboard_${Date.now()}.png`, { type: blob.type || "image/png" })
            );
          }
        }
      }
      if (pasted.length > 0) addFiles(pasted);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addFiles]);

  const removeFile = (id) => {
    setQueue((prev) => {
      const target = prev.find((x) => x.id === id);
      if (target?.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((x) => x.id !== id);
    });
  };

  const handleSample = async (sampleId) => {
    const file = await createSampleNoteFile(sampleId);
    await addFiles([file]);
  };

  const updateOption = (field, value) => {
    const next = saveSettings({ ...settings, [field]: value });
    setSettings(next);
  };

  const runSingleItem = async (item, index, total) => {
    const effectiveEngine =
      backendInfo.status === "down" || engine === "BrowserOCR" ? "BrowserOCR" : engine;

    if (effectiveEngine === "BrowserOCR") {
      setStatusNote(
        `[${index + 1}/${total}] Running In-Browser WASM OCR on ${item.file.name}...`
      );
      const res = await recognizeInBrowser(item.file, settings.language, (pct) => {
        const overall = Math.round(((index + pct / 100) / total) * 100);
        setProgress(overall);
      });
      const enriched = { ...res, previewUrl: item.previewUrl };
      if (settings.autoSave !== false) {
        const savedLocal = saveLocalHistoryItem(enriched);
        enriched.id = savedLocal.id;
        enriched.isLocal = true;
      }
      return enriched;
    }

    setStatusNote(`[${index + 1}/${total}] Recognizing ${item.file.name} via ${engine}...`);
    const fd = new FormData();
    fd.append("file", item.file);
    fd.append("engine", engine);
    fd.append("language", settings.language || "English");
    fd.append("gpu", String(Boolean(settings.gpuMode)));
    fd.append("auto_save", String(settings.autoSave !== false));
    fd.append("beam_size", String(settings.beamSize || 4));
    fd.append("spell_check", String(settings.spellCheck !== false));
    fd.append("preprocess_mode", settings.preprocessMode || "handwriting");

    if (engine === "vision_llm") {
      fd.append("vision_provider", settings.visionProvider || "gemini");
      const key = loadVisionApiKey();
      if (key) fd.append("api_key", key);
    }

    const res = await recognizeDocument(fd, {
      engine,
      onUploadProgress: (ev) => {
        if (ev.total) {
          const uploadPct = Math.round((ev.loaded * 40) / ev.total);
          const overall = Math.round(((index * 100 + uploadPct) / total));
          setProgress(Math.min(95, overall));
        }
      },
    });
    return { ...res.data, previewUrl: item.previewUrl };
  };

  const recognizeAll = async () => {
    if (queue.length === 0) return;
    setErrorBanner("");
    saveSettings({ ...settings, engine });
    setLoading(true);
    setProgress(5);

    try {
      const results = [];
      for (let i = 0; i < queue.length; i += 1) {
        const out = await runSingleItem(queue[i], i, queue.length);
        results.push(out);
        setProgress(Math.round(((i + 1) / queue.length) * 100));
      }

      const primary = results[0];
      saveActiveResult({ ...primary, batchResults: results });
      navigate("/results", { state: { result: primary, batchResults: results } });
    } catch (err) {
      console.error(err);
      const detail = err.response?.data?.detail || err.message || "OCR failed.";
      setErrorBanner(detail);
    } finally {
      setLoading(false);
      setStatusNote("");
    }
  };

  const formatSize = (b) =>
    b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / (1024 * 1024)).toFixed(2)} MB`;

  const engineMeta = (val) => backendInfo.engines.find((e) => e.id.toLowerCase() === val.toLowerCase());

  return (
    <div style={{ maxWidth: "960px", margin: "0 auto", padding: "24px", animation: "fadeIn 0.4s ease both" }}>
      <div style={{ marginBottom: "22px" }}>
        <h1 style={{ fontSize: "28px", fontWeight: 800, color: "var(--text-primary)", marginBottom: "6px" }}>
          Upload & Recognize
        </h1>
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
          Drop images or multi-page PDFs, paste screenshots with <kbd style={{ padding: "1px 6px", borderRadius: "4px", background: "var(--code-bg)" }}>Ctrl+V</kbd>, capture via camera, or load a sample note.
        </p>
      </div>

      {/* Status Banner */}
      {backendInfo.status === "down" && (
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "12px",
            padding: "14px 18px",
            borderRadius: "12px",
            marginBottom: "20px",
            background: "rgba(245,158,11,0.09)",
            border: "1px solid rgba(245,158,11,0.3)",
          }}
        >
          <WifiOff size={18} color="#f59e0b" style={{ marginTop: "2px", flexShrink: 0 }} />
          <div style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.6 }}>
            <strong style={{ color: "#fbbf24" }}>FastAPI Backend Offline — Browser OCR Mode Active.</strong>{" "}
            Client-side WebAssembly OCR (Tesseract.js) works right here on GitHub Pages with no server.
            For TrOCR, PaddleOCR, and multi-page PDFs, run{" "}
            <code style={{ background: "var(--code-bg)", padding: "1px 6px", borderRadius: "4px" }}>
              uvicorn backend.app:app --port 8000
            </code>{" "}
            locally or set your hosted API URL in Settings.
          </div>
        </div>
      )}

      {backendInfo.status === "ok" && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 16px",
            borderRadius: "10px",
            marginBottom: "20px",
            background: "rgba(34,197,94,0.08)",
            border: "1px solid rgba(34,197,94,0.25)",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#22c55e", fontWeight: 600 }}>
            <CheckCircle2 size={16} /> Backend Connected — All Server Engines Ready
          </div>
          <span style={{ fontSize: "12px", color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: "5px" }}>
            <Cpu size={13} /> {backendInfo.gpu ? "CUDA GPU Active" : "CPU Inference"}
          </span>
        </div>
      )}

      {/* Quick Actions Bar */}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "16px" }}>
        <button
          onClick={() => setCameraOpen(true)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "7px",
            padding: "8px 14px",
            borderRadius: "9px",
            background: "var(--bg-glass)",
            border: "1px solid var(--border)",
            color: "var(--text-secondary)",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          <Camera size={15} /> Camera Scan
        </button>

        {SAMPLE_NOTES.map((s) => (
          <button
            key={s.id}
            onClick={() => handleSample(s.id)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "7px",
              padding: "8px 14px",
              borderRadius: "9px",
              background: "rgba(99,102,241,0.1)",
              border: "1px solid rgba(99,102,241,0.25)",
              color: "var(--accent-light)",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            <Sparkles size={14} /> Sample: {s.title}
          </button>
        ))}

        <div
          style={{
            marginLeft: "auto",
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            fontSize: "12px",
            color: "var(--text-muted)",
          }}
        >
          <Clipboard size={13} /> Paste image supported
        </div>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        style={{
          border: `2px dashed ${dragging ? "var(--accent)" : "var(--border-hover)"}`,
          borderRadius: "18px",
          padding: queue.length ? "24px" : "48px 24px",
          textAlign: "center",
          background: dragging ? "rgba(99,102,241,0.08)" : "var(--bg-glass)",
          cursor: "pointer",
          transition: "all 0.2s",
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.bmp,.tif,.tiff,.webp,.pdf"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
          style={{ display: "none" }}
        />

        <UploadIcon size={34} color="var(--accent-light)" style={{ marginBottom: "10px" }} />
        <div style={{ fontSize: "17px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "6px" }}>
          {queue.length
            ? "Drop or click to add more files to batch queue"
            : "Drop handwritten images or PDFs here, or click to browse"}
        </div>
        <div style={{ color: "var(--text-muted)", fontSize: "13px" }}>
          {FORMATS.join(" · ")} · Up to 25 MB per file · Batch supported
        </div>
      </div>

      {/* File Queue */}
      {queue.length > 0 && (
        <div style={{ marginTop: "16px", display: "grid", gap: "10px" }}>
          {queue.map((item) => (
            <div
              key={item.id}
              className="glass-card"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "14px",
                padding: "10px 14px",
              }}
            >
              {item.previewUrl ? (
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  style={{
                    width: "54px",
                    height: "54px",
                    objectFit: "cover",
                    borderRadius: "9px",
                    border: "1px solid var(--border)",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: "54px",
                    height: "54px",
                    borderRadius: "9px",
                    background: "var(--bg-elevated)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "var(--accent-light)",
                  }}
                >
                  <FileText size={22} />
                </div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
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
                  {item.file.name}
                </div>
                <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                  {item.file.type || "PDF"} · {formatSize(item.file.size)}
                </div>
              </div>
              <button
                onClick={() => removeFile(item.id)}
                aria-label={`Remove ${item.file.name}`}
                style={{
                  padding: "7px 10px",
                  borderRadius: "8px",
                  background: "rgba(244,63,94,0.12)",
                  color: "#f87171",
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Engine Selector */}
      <div style={{ marginTop: "26px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "12px",
          }}
        >
          <span
            style={{
              fontSize: "12px",
              fontWeight: 700,
              color: "var(--text-secondary)",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            Select OCR Engine
          </span>
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "5px 12px",
              borderRadius: "8px",
              background: "var(--bg-glass)",
              border: "1px solid var(--border)",
              color: "var(--text-secondary)",
              fontSize: "12px",
              fontWeight: 600,
            }}
          >
            <SlidersHorizontal size={13} />
            {showAdvanced ? "Hide Options" : "Accuracy Options"}
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: "10px",
          }}
        >
          {ENGINES.map((eng) => {
            const disabledBecauseOffline = backendInfo.status === "down" && !eng.localWasm;
            const meta = engineMeta(eng.value);
            const selected = engine === eng.value;
            return (
              <button
                key={eng.value}
                onClick={() => !disabledBecauseOffline && setEngine(eng.value)}
                disabled={disabledBecauseOffline}
                style={{
                  padding: "13px 14px",
                  borderRadius: "12px",
                  border: selected
                    ? `1.5px solid ${eng.color}`
                    : "1px solid var(--border)",
                  background: selected ? `${eng.color}1a` : "var(--bg-glass)",
                  opacity: disabledBecauseOffline ? 0.45 : 1,
                  cursor: disabledBecauseOffline ? "not-allowed" : "pointer",
                  textAlign: "left",
                  transition: "all 0.2s",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                  <div
                    style={{
                      width: "8px",
                      height: "8px",
                      borderRadius: "50%",
                      background: selected ? eng.color : "var(--text-muted)",
                    }}
                  />
                  <span style={{ fontWeight: 700, fontSize: "13px", color: "var(--text-primary)" }}>
                    {eng.label}
                  </span>
                </div>
                <div style={{ fontSize: "11px", color: "var(--text-muted)", paddingLeft: "16px" }}>
                  {disabledBecauseOffline
                    ? "Requires backend"
                    : meta && meta.available === false
                    ? "Not installed"
                    : eng.tag}
                </div>
              </button>
            );
          })}
        </div>

        {/* Advanced Options Drawer */}
        {showAdvanced && (
          <div
            className="glass-card"
            style={{
              marginTop: "12px",
              padding: "16px",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "12px",
              animation: "slideDown 0.2s ease",
            }}
          >
            <div>
              <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "6px", fontWeight: 600 }}>
                Language
              </div>
              <select
                value={settings.language}
                onChange={(e) => updateOption("language", e.target.value)}
                style={{
                  width: "100%",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  background: "var(--bg-input)",
                  border: "1px solid var(--border)",
                  color: "var(--text-primary)",
                  fontSize: "13px",
                }}
              >
                {["English", "Hindi", "French", "Spanish", "German", "Arabic", "Chinese"].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "6px", fontWeight: 600 }}>
                Preprocessing
              </div>
              <select
                value={settings.preprocessMode}
                onChange={(e) => updateOption("preprocessMode", e.target.value)}
                style={{
                  width: "100%",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  background: "var(--bg-input)",
                  border: "1px solid var(--border)",
                  color: "var(--text-primary)",
                  fontSize: "13px",
                }}
              >
                <option value="handwriting">Handwriting (Shadow + CLAHE)</option>
                <option value="printed">Printed Binary Threshold</option>
                <option value="light">Light Deskew Only</option>
              </select>
            </div>

            <div>
              <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "6px", fontWeight: 600 }}>
                TrOCR Decoding
              </div>
              <select
                value={settings.beamSize}
                onChange={(e) => updateOption("beamSize", Number(e.target.value))}
                style={{
                  width: "100%",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  background: "var(--bg-input)",
                  border: "1px solid var(--border)",
                  color: "var(--text-primary)",
                  fontSize: "13px",
                }}
              >
                <option value={4}>Beam Search (×4 Accuracy)</option>
                <option value={1}>Greedy Decoding (Fast)</option>
              </select>
            </div>

            <div style={{ display: "flex", alignItems: "center", paddingTop: "18px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "var(--text-secondary)", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={settings.spellCheck !== false}
                  onChange={(e) => updateOption("spellCheck", e.target.checked)}
                />
                Spell-check & acronym fix
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Error Message */}
      {errorBanner && (
        <div
          style={{
            marginTop: "16px",
            padding: "12px 16px",
            borderRadius: "10px",
            background: "rgba(244,63,94,0.1)",
            border: "1px solid rgba(244,63,94,0.3)",
            color: "#f87171",
            fontSize: "13px",
          }}
        >
          {errorBanner}
        </div>
      )}

      {/* Progress */}
      {loading && (
        <div style={{ marginTop: "22px", animation: "fadeIn 0.3s ease" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              {statusNote || `Processing with ${engine}...`}
            </span>
            <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--accent-light)" }}>
              {progress}%
            </span>
          </div>
          <div style={{ height: "7px", background: "var(--bg-elevated)", borderRadius: "99px", overflow: "hidden" }}>
            <div
              style={{
                height: "100%",
                width: `${progress}%`,
                background: "linear-gradient(90deg, var(--accent), var(--teal))",
                transition: "width 0.25s ease",
              }}
            />
          </div>
        </div>
      )}

      {/* CTA */}
      <div style={{ marginTop: "24px", display: "flex", gap: "12px", flexWrap: "wrap" }}>
        <button
          onClick={recognizeAll}
          disabled={loading || queue.length === 0}
          style={{
            flex: "1 1 220px",
            padding: "15px 28px",
            background:
              loading || queue.length === 0
                ? "var(--bg-elevated)"
                : "linear-gradient(135deg, var(--accent), #4f46e5)",
            color: loading || queue.length === 0 ? "var(--text-muted)" : "#fff",
            borderRadius: "12px",
            fontWeight: 700,
            fontSize: "15px",
            cursor: loading || queue.length === 0 ? "not-allowed" : "pointer",
            boxShadow: loading || queue.length === 0 ? "none" : "0 6px 24px var(--accent-glow)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
          }}
        >
          {loading ? (
            <>
              <div
                style={{
                  width: "18px",
                  height: "18px",
                  border: "2px solid rgba(255,255,255,0.3)",
                  borderTop: "2px solid #fff",
                  borderRadius: "50%",
                  animation: "spin 0.8s linear infinite",
                }}
              />
              Processing...
            </>
          ) : (
            <>
              <Sparkles size={17} />
              Start Recognition {queue.length > 1 ? `(${queue.length} Files)` : ""}
            </>
          )}
        </button>
      </div>

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => addFiles([file])}
      />
    </div>
  );
}
