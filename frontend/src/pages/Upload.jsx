import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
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
  { value: "TrOCR", label: "TrOCR Base (Recommended for Handwriting)", localWasm: false },
  { value: "trocr-large", label: "TrOCR Large (Highest Local Accuracy)", localWasm: false },
  { value: "EasyOCR", label: "EasyOCR (Multilingual & Scene Text)", localWasm: false },
  { value: "PaddleOCR", label: "PaddleOCR (Structured Documents)", localWasm: false },
  { value: "Tesseract", label: "Tesseract (Printed Scans)", localWasm: false },
  { value: "vision_llm", label: "Vision LLM (Gemini / OpenAI API Key)", localWasm: false },
  { value: "BrowserOCR", label: "Browser OCR (Offline WASM — No Backend Needed)", localWasm: true },
];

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

  const [queue, setQueue] = useState([]);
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
        setProgress(Math.round(((index + pct / 100) / total) * 100));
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
          setProgress(Math.min(95, Math.round((index * 100 + uploadPct) / total)));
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
      setErrorBanner(err.response?.data?.detail || err.message || "OCR failed.");
    } finally {
      setLoading(false);
      setStatusNote("");
    }
  };

  const formatSize = (b) =>
    b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / (1024 * 1024)).toFixed(2)} MB`;

  return (
    <div style={{ maxWidth: "1050px", margin: "12px auto", padding: "8px" }}>
      <h1 style={{ fontSize: "28px", fontWeight: 700, marginBottom: "8px" }}>Upload Document</h1>
      <p style={{ color: "var(--text-secondary)", fontSize: "14px", marginBottom: "20px" }}>
        Upload images or multi-page PDFs, paste screenshots (Ctrl+V), scan with camera, or try a sample note.
      </p>

      {/* Backend status strip */}
      {backendInfo.status === "down" && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: "8px",
            marginBottom: "18px",
            background: "#fffbeb",
            border: "1px solid #fcd34d",
            color: "#92400e",
            fontSize: "13px",
          }}
        >
          <strong>Backend Server Offline — Browser WASM Mode Active.</strong> Client-side OCR works directly
          in-browser with no server. To run TrOCR or multi-page PDFs, start FastAPI locally (
          <code>uvicorn backend.app:app --port 8000</code>) or configure your API URL in Settings.
        </div>
      )}

      {backendInfo.status === "ok" && (
        <div
          style={{
            padding: "10px 16px",
            borderRadius: "8px",
            marginBottom: "18px",
            background: "#ecfdf5",
            border: "1px solid #a7f3d0",
            color: "#065f46",
            fontSize: "13px",
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
          <span>
            <strong>Backend Connected</strong> — Server OCR engines ready
          </span>
          <span>Device: {backendInfo.gpu ? "CUDA GPU" : "CPU"}</span>
        </div>
      )}

      {/* Main White Upload Card */}
      <div className="classic-card" style={{ padding: "28px", borderRadius: "14px" }}>
        {/* Action bar */}
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "18px" }}>
          <button
            onClick={() => setCameraOpen(true)}
            style={{
              padding: "8px 14px",
              borderRadius: "8px",
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-strong)",
              color: "var(--text-primary)",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            Camera Scan
          </button>

          {SAMPLE_NOTES.map((s) => (
            <button
              key={s.id}
              onClick={() => handleSample(s.id)}
              style={{
                padding: "8px 14px",
                borderRadius: "8px",
                background: "var(--accent-soft)",
                border: "1px solid var(--accent-border)",
                color: "var(--accent)",
                fontSize: "13px",
                fontWeight: 600,
              }}
            >
              Load Sample: {s.title}
            </button>
          ))}
        </div>

        {/* Drop Box */}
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
            border: `2px dashed ${dragging ? "var(--accent)" : "var(--border-strong)"}`,
            borderRadius: "12px",
            padding: queue.length ? "20px" : "42px 20px",
            textAlign: "center",
            background: dragging ? "var(--accent-soft)" : "var(--bg-elevated)",
            cursor: "pointer",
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
          <div style={{ fontWeight: 600, fontSize: "16px", marginBottom: "6px", color: "var(--text-primary)" }}>
            {queue.length
              ? "Click or drop here to add more files"
              : "Click to choose files or drag & drop images / PDFs here"}
          </div>
          <div style={{ fontSize: "13px", color: "var(--text-muted)" }}>
            Supported: JPG, JPEG, PNG, BMP, TIFF, WEBP, PDF · Max 25 MB
          </div>
        </div>

        {/* File Queue */}
        {queue.length > 0 && (
          <div style={{ marginTop: "18px", display: "grid", gap: "10px" }}>
            {queue.map((item) => (
              <div
                key={item.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border)",
                }}
              >
                {item.previewUrl && (
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    style={{
                      width: "56px",
                      height: "56px",
                      objectFit: "cover",
                      borderRadius: "8px",
                      border: "1px solid var(--border)",
                    }}
                  />
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: "14px",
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
                  style={{
                    padding: "6px 12px",
                    borderRadius: "6px",
                    border: "none",
                    background: "var(--danger)",
                    color: "#fff",
                    fontSize: "13px",
                    fontWeight: 600,
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Engine Selection Dropdown */}
        <div style={{ marginTop: "22px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "8px",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <label style={{ fontWeight: 700, fontSize: "14px", color: "var(--text-primary)" }}>
              Select OCR Engine:
            </label>
            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              style={{
                padding: "5px 12px",
                borderRadius: "6px",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-strong)",
                color: "var(--text-primary)",
                fontSize: "12px",
                fontWeight: 600,
              }}
            >
              {showAdvanced ? "Hide Options" : "Accuracy Options"}
            </button>
          </div>

          <select
            value={engine}
            onChange={(e) => setEngine(e.target.value)}
            style={{
              padding: "10px 14px",
              borderRadius: "8px",
              border: "1px solid var(--border-strong)",
              background: "var(--bg-input)",
              color: "var(--text-primary)",
              fontSize: "15px",
              width: "100%",
              maxWidth: "460px",
              cursor: "pointer",
            }}
          >
            {ENGINES.map((eng) => {
              const disabledOffline = backendInfo.status === "down" && !eng.localWasm;
              return (
                <option key={eng.value} value={eng.value} disabled={disabledOffline}>
                  {eng.label} {disabledOffline ? "[Requires Backend]" : ""}
                </option>
              );
            })}
          </select>

          {showAdvanced && (
            <div
              style={{
                marginTop: "14px",
                padding: "16px",
                borderRadius: "10px",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "12px",
              }}
            >
              <div>
                <div style={{ fontSize: "12px", fontWeight: 600, marginBottom: "5px" }}>Language</div>
                <select
                  value={settings.language}
                  onChange={(e) => updateOption("language", e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px",
                    borderRadius: "6px",
                    border: "1px solid var(--border-strong)",
                    background: "var(--bg-input)",
                    color: "var(--text-primary)",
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
                <div style={{ fontSize: "12px", fontWeight: 600, marginBottom: "5px" }}>Preprocessing</div>
                <select
                  value={settings.preprocessMode}
                  onChange={(e) => updateOption("preprocessMode", e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px",
                    borderRadius: "6px",
                    border: "1px solid var(--border-strong)",
                    background: "var(--bg-input)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="handwriting">Handwriting (Shadow + CLAHE)</option>
                  <option value="printed">Printed Scan Threshold</option>
                  <option value="light">Light Deskew Only</option>
                </select>
              </div>

              <div>
                <div style={{ fontSize: "12px", fontWeight: 600, marginBottom: "5px" }}>TrOCR Beam Search</div>
                <select
                  value={settings.beamSize}
                  onChange={(e) => updateOption("beamSize", Number(e.target.value))}
                  style={{
                    width: "100%",
                    padding: "8px",
                    borderRadius: "6px",
                    border: "1px solid var(--border-strong)",
                    background: "var(--bg-input)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value={4}>Beam Search (4 — Accurate)</option>
                  <option value={1}>Greedy (1 — Fast)</option>
                </select>
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", paddingTop: "18px" }}>
                <input
                  type="checkbox"
                  checked={settings.spellCheck !== false}
                  onChange={(e) => updateOption("spellCheck", e.target.checked)}
                />
                Spell-check output
              </label>
            </div>
          )}
        </div>

        {errorBanner && (
          <div
            style={{
              marginTop: "16px",
              padding: "10px 14px",
              borderRadius: "8px",
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#991b1b",
              fontSize: "13px",
            }}
          >
            {errorBanner}
          </div>
        )}

        <button
          onClick={recognizeAll}
          disabled={loading || queue.length === 0}
          style={{
            marginTop: "22px",
            padding: "12px 26px",
            border: "none",
            borderRadius: "8px",
            background: loading || queue.length === 0 ? "#94a3b8" : "var(--accent)",
            color: "#ffffff",
            cursor: loading || queue.length === 0 ? "not-allowed" : "pointer",
            fontSize: "15px",
            fontWeight: 600,
          }}
        >
          {loading
            ? "Processing..."
            : queue.length > 1
            ? `Start OCR (${queue.length} Files)`
            : "Start OCR"}
        </button>
      </div>

      {/* Classic Loader Box */}
      {loading && (
        <div
          className="classic-card"
          style={{
            maxWidth: "520px",
            margin: "28px auto 0",
            padding: "24px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: "44px",
              height: "44px",
              border: "5px solid var(--border)",
              borderTop: "5px solid var(--accent)",
              borderRadius: "50%",
              animation: "spin 0.9s linear infinite",
              margin: "0 auto 14px",
            }}
          />
          <div style={{ fontWeight: 700, fontSize: "16px", marginBottom: "6px" }}>
            {statusNote || `Processing with ${engine}...`}
          </div>
          <div
            style={{
              width: "100%",
              height: "10px",
              background: "var(--border)",
              borderRadius: "999px",
              overflow: "hidden",
              marginTop: "12px",
            }}
          >
            <div
              style={{
                width: `${progress}%`,
                height: "100%",
                background: "var(--accent)",
                transition: "width 0.25s ease",
              }}
            />
          </div>
          <div style={{ marginTop: "8px", fontWeight: 700, fontSize: "14px" }}>{progress}%</div>
        </div>
      )}

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => addFiles([file])}
      />
    </div>
  );
}
