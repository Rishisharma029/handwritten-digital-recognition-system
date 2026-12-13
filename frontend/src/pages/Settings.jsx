import React, { useEffect, useState } from "react";
import { health } from "../services/api";
import {
  defaultSettings,
  loadSettings,
  loadVisionApiKey,
  saveSettings,
  saveVisionApiKey,
} from "../utils/settings";

const ENGINES = [
  "TrOCR",
  "trocr-large",
  "EasyOCR",
  "PaddleOCR",
  "Tesseract",
  "vision_llm",
  "BrowserOCR",
];
const LANGUAGES = ["English", "Hindi", "French", "Spanish", "German", "Arabic", "Chinese"];

export default function Settings() {
  const [settings, setSettings] = useState(defaultSettings);
  const [visionKey, setVisionKey] = useState("");
  const [saved, setSaved] = useState(false);
  const [connMsg, setConnMsg] = useState("");

  useEffect(() => {
    setSettings(loadSettings());
    setVisionKey(loadVisionApiKey());
  }, []);

  const updateSetting = (field, value) => {
    const next = saveSettings({ ...settings, [field]: value });
    setSettings(next);
    if (field === "theme") {
      window.dispatchEvent(new window.Event("hdrs-theme-change"));
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  };

  const testBackend = async () => {
    setConnMsg("Testing...");
    try {
      const res = await health(settings.apiRootUrl);
      setConnMsg(
        `Connected (${res.data?.version || "v2"} · DB: ${res.data?.database || "ok"} · ${res.data?.gpu_available ? "CUDA GPU" : "CPU"})`
      );
    } catch {
      setConnMsg("Backend unreachable — Browser OCR fallback remains active.");
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: "8px",
    border: "1px solid var(--border-strong)",
    background: "var(--bg-input)",
    color: "var(--text-primary)",
    fontSize: "14px",
  };

  return (
    <div style={{ maxWidth: "900px", margin: "12px auto", padding: "8px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
        <h1 style={{ fontSize: "28px", fontWeight: 700 }}>Settings</h1>
        {saved && (
          <span
            style={{
              padding: "6px 12px",
              borderRadius: "6px",
              background: "#ecfdf5",
              border: "1px solid #a7f3d0",
              color: "#065f46",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            Saved
          </span>
        )}
      </div>

      <div className="classic-card" style={{ padding: "26px" }}>
        {/* Backend URL */}
        <div style={{ marginBottom: "18px" }}>
          <span style={{ display: "block", marginBottom: "6px", fontWeight: 600, fontSize: "14px" }}>
            Backend API URL
          </span>
          <div style={{ display: "flex", gap: "8px" }}>
            <input
              value={settings.apiRootUrl}
              onChange={(e) => updateSetting("apiRootUrl", e.target.value)}
              placeholder="http://localhost:8000"
              style={inputStyle}
            />
            <button
              onClick={testBackend}
              style={{
                padding: "0 16px",
                borderRadius: "8px",
                border: "none",
                background: "var(--accent)",
                color: "#fff",
                fontWeight: 600,
                fontSize: "13px",
                whiteSpace: "nowrap",
              }}
            >
              Test
            </button>
          </div>
          {connMsg && (
            <div style={{ marginTop: "6px", fontSize: "12px", color: "var(--text-secondary)" }}>
              {connMsg}
            </div>
          )}
        </div>

        <label style={{ display: "block", marginBottom: "18px" }}>
          <span style={{ display: "block", marginBottom: "6px", fontWeight: 600, fontSize: "14px" }}>
            Default OCR Engine
          </span>
          <select
            value={settings.engine}
            onChange={(e) => updateSetting("engine", e.target.value)}
            style={inputStyle}
          >
            {ENGINES.map((eng) => (
              <option key={eng} value={eng}>
                {eng}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "block", marginBottom: "18px" }}>
          <span style={{ display: "block", marginBottom: "6px", fontWeight: 600, fontSize: "14px" }}>
            Language
          </span>
          <select
            value={settings.language}
            onChange={(e) => updateSetting("language", e.target.value)}
            style={inputStyle}
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "block", marginBottom: "18px" }}>
          <span style={{ display: "block", marginBottom: "6px", fontWeight: 600, fontSize: "14px" }}>
            Image Preprocessing Mode
          </span>
          <select
            value={settings.preprocessMode}
            onChange={(e) => updateSetting("preprocessMode", e.target.value)}
            style={inputStyle}
          >
            <option value="handwriting">Handwriting (Shadow Removal + CLAHE)</option>
            <option value="printed">Printed Scan (Adaptive Threshold)</option>
            <option value="light">Light (Deskew Only)</option>
          </select>
        </label>

        <label style={{ display: "block", marginBottom: "18px" }}>
          <span style={{ display: "block", marginBottom: "6px", fontWeight: 600, fontSize: "14px" }}>
            TrOCR Decoding Mode
          </span>
          <select
            value={settings.beamSize}
            onChange={(e) => updateSetting("beamSize", Number(e.target.value))}
            style={inputStyle}
          >
            <option value={4}>Beam Search (4 — High Accuracy)</option>
            <option value={1}>Greedy Decoding (1 — Faster)</option>
          </select>
        </label>

        <label style={{ display: "block", marginBottom: "18px" }}>
          <span style={{ display: "block", marginBottom: "6px", fontWeight: 600, fontSize: "14px" }}>
            Vision LLM Provider (Optional)
          </span>
          <select
            value={settings.visionProvider}
            onChange={(e) => updateSetting("visionProvider", e.target.value)}
            style={inputStyle}
          >
            <option value="gemini">Google Gemini Vision</option>
            <option value="openai">OpenAI Vision</option>
          </select>
        </label>

        <label style={{ display: "block", marginBottom: "18px" }}>
          <span style={{ display: "block", marginBottom: "6px", fontWeight: 600, fontSize: "14px" }}>
            Session Vision API Key (Optional — cleared when tab closes)
          </span>
          <input
            type="password"
            value={visionKey}
            onChange={(e) => {
              setVisionKey(e.target.value);
              saveVisionApiKey(e.target.value);
              setSaved(true);
              setTimeout(() => setSaved(false), 1600);
            }}
            placeholder="Optional API key (leave empty if configured in backend .env)"
            style={inputStyle}
          />
        </label>

        <label style={{ display: "block", marginBottom: "18px" }}>
          <span style={{ display: "block", marginBottom: "6px", fontWeight: 600, fontSize: "14px" }}>
            Confidence Threshold: {settings.confidenceThreshold}%
          </span>
          <input
            type="range"
            min="0"
            max="100"
            value={settings.confidenceThreshold}
            onChange={(e) => updateSetting("confidenceThreshold", Number(e.target.value))}
            style={{ width: "100%", accentColor: "#2563eb" }}
          />
        </label>

        <label style={{ display: "block", marginBottom: "18px" }}>
          <span style={{ display: "block", marginBottom: "6px", fontWeight: 600, fontSize: "14px" }}>
            Theme
          </span>
          <select
            value={settings.theme}
            onChange={(e) => updateSetting("theme", e.target.value)}
            style={inputStyle}
          >
            <option value="light">Light (Classic)</option>
            <option value="dark">Dark (Slate)</option>
          </select>
        </label>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "22px" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px" }}>
            <input
              type="checkbox"
              checked={settings.spellCheck !== false}
              onChange={(e) => updateSetting("spellCheck", e.target.checked)}
            />
            Enable contextual spell-check and acronym preservation
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px" }}>
            <input
              type="checkbox"
              checked={settings.gpuMode}
              onChange={(e) => updateSetting("gpuMode", e.target.checked)}
            />
            Enable GPU Mode (when backend CUDA/MPS is available)
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px" }}>
            <input
              type="checkbox"
              checked={settings.autoSave}
              onChange={(e) => updateSetting("autoSave", e.target.checked)}
            />
            Auto-save OCR results to History
          </label>
        </div>

        <button
          onClick={() => {
            const reset = saveSettings(defaultSettings);
            setSettings(reset);
            saveVisionApiKey("");
            setVisionKey("");
            window.dispatchEvent(new window.Event("hdrs-theme-change"));
            setSaved(true);
            setTimeout(() => setSaved(false), 1600);
          }}
          style={{
            padding: "9px 18px",
            borderRadius: "8px",
            border: "none",
            background: "var(--danger)",
            color: "#ffffff",
            fontWeight: 600,
            fontSize: "13px",
          }}
        >
          Reset to Defaults
        </button>
      </div>
    </div>
  );
}
