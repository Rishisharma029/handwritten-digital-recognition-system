import React, { useEffect, useState } from "react";
import { CheckCircle2, Globe, KeyRound, Moon, RotateCcw, Sun, WifiOff } from "lucide-react";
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
const PREPROCESS_MODES = [
  { value: "handwriting", label: "Handwriting (Shadow Removal + CLAHE)" },
  { value: "printed", label: "Printed Scan (Adaptive Threshold)" },
  { value: "light", label: "Light (Deskew Only)" },
];

function SettingRow({ label, hint, children }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: "24px",
        padding: "20px 0",
        borderBottom: "1px solid var(--border)",
        flexWrap: "wrap",
      }}
    >
      <div style={{ flex: "1 1 220px" }}>
        <div style={{ fontWeight: 600, fontSize: "14px", color: "var(--text-primary)", marginBottom: "4px" }}>
          {label}
        </div>
        {hint && (
          <div style={{ fontSize: "12px", color: "var(--text-muted)", lineHeight: 1.55 }}>{hint}</div>
        )}
      </div>
      <div style={{ flex: "1 1 250px" }}>{children}</div>
    </div>
  );
}

function StyledSelect({ value, onChange, options }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{
        width: "100%",
        padding: "10px 36px 10px 14px",
        background: "var(--bg-input)",
        border: "1px solid var(--border)",
        borderRadius: "10px",
        color: "var(--text-primary)",
        fontSize: "14px",
        cursor: "pointer",
        outline: "none",
      }}
    >
      {options.map((o) => {
        const val = typeof o === "string" ? o : o.value;
        const lbl = typeof o === "string" ? o : o.label;
        return (
          <option key={val} value={val} style={{ background: "var(--bg-surface)", color: "var(--text-primary)" }}>
            {lbl}
          </option>
        );
      })}
    </select>
  );
}

function Toggle({ checked, onChange, label }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: "12px", cursor: "pointer" }}>
      <div
        onClick={() => onChange(!checked)}
        style={{
          width: "44px",
          height: "24px",
          borderRadius: "99px",
          background: checked
            ? "linear-gradient(135deg, var(--accent), #4f46e5)"
            : "var(--bg-elevated)",
          border: `1px solid ${checked ? "rgba(99,102,241,0.5)" : "var(--border)"}`,
          position: "relative",
          transition: "all 0.25s",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "3px",
            left: checked ? "22px" : "3px",
            width: "16px",
            height: "16px",
            background: "#fff",
            borderRadius: "50%",
            transition: "left 0.25s cubic-bezier(0.4,0,0.2,1)",
            boxShadow: "0 1px 4px rgba(0,0,0,0.4)",
          }}
        />
      </div>
      <span style={{ fontSize: "14px", color: "var(--text-secondary)" }}>{label}</span>
    </label>
  );
}

export default function Settings() {
  const [settings, setSettings] = useState(defaultSettings);
  const [visionKey, setVisionKey] = useState("");
  const [saved, setSaved] = useState(false);
  const [connState, setConnState] = useState({ status: "idle", message: "" });

  useEffect(() => {
    setSettings(loadSettings());
    setVisionKey(loadVisionApiKey());
  }, []);

  const update = (field, value) => {
    const next = saveSettings({ ...settings, [field]: value });
    setSettings(next);
    if (field === "theme") {
      window.dispatchEvent(new window.Event("hdrs-theme-change"));
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const handleTestConnection = async () => {
    setConnState({ status: "testing", message: "Checking backend..." });
    try {
      const res = await health(settings.apiRootUrl);
      setConnState({
        status: "ok",
        message: `Connected (${res.data?.version || "v2"} · DB: ${res.data?.database || "ok"} · GPU: ${res.data?.gpu_available ? "Yes" : "CPU"})`,
      });
    } catch {
      setConnState({
        status: "error",
        message: "Unreachable — browser OCR fallback remains active.",
      });
    }
  };

  return (
    <div style={{ maxWidth: "780px", margin: "0 auto", padding: "24px", animation: "fadeIn 0.4s ease both" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "28px",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <h1 style={{ fontSize: "28px", fontWeight: 800, color: "var(--text-primary)", marginBottom: "4px" }}>
            Settings
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
            Configure OCR accuracy, theme, backend endpoint, and Vision LLM options
          </p>
        </div>
        <div
          style={{
            padding: "7px 14px",
            borderRadius: "8px",
            fontSize: "13px",
            fontWeight: 600,
            background: saved ? "rgba(34,197,94,0.12)" : "transparent",
            border: saved ? "1px solid rgba(34,197,94,0.3)" : "1px solid transparent",
            color: saved ? "#22c55e" : "transparent",
            transition: "all 0.25s",
          }}
        >
          ✓ Saved
        </div>
      </div>

      <div className="glass-card" style={{ padding: "8px 24px 20px" }}>
        {/* Backend Connection */}
        <div style={{ padding: "14px 0 0", fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.1em", textTransform: "uppercase" }}>
          Backend Connection
        </div>

        <SettingRow
          label="Backend API URL"
          hint="Point to your local FastAPI server (http://localhost:8000) or a hosted endpoint for GitHub Pages."
        >
          <div style={{ display: "grid", gap: "8px" }}>
            <div style={{ display: "flex", gap: "8px" }}>
              <div style={{ position: "relative", flex: 1 }}>
                <Globe
                  size={15}
                  style={{
                    position: "absolute",
                    left: "12px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--text-muted)",
                  }}
                />
                <input
                  value={settings.apiRootUrl}
                  onChange={(e) => update("apiRootUrl", e.target.value)}
                  placeholder="http://localhost:8000"
                  style={{
                    width: "100%",
                    padding: "10px 12px 10px 36px",
                    background: "var(--bg-input)",
                    border: "1px solid var(--border)",
                    borderRadius: "10px",
                    color: "var(--text-primary)",
                    fontSize: "13px",
                    outline: "none",
                  }}
                />
              </div>
              <button
                onClick={handleTestConnection}
                style={{
                  padding: "0 14px",
                  borderRadius: "10px",
                  background: "rgba(99,102,241,0.16)",
                  border: "1px solid rgba(99,102,241,0.35)",
                  color: "var(--accent-light)",
                  fontWeight: 600,
                  fontSize: "13px",
                  whiteSpace: "nowrap",
                }}
              >
                Test
              </button>
            </div>
            {connState.status !== "idle" && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "12px",
                  color:
                    connState.status === "ok"
                      ? "#22c55e"
                      : connState.status === "error"
                      ? "#f59e0b"
                      : "var(--text-muted)",
                }}
              >
                {connState.status === "ok" ? <CheckCircle2 size={14} /> : <WifiOff size={14} />}
                <span>{connState.message}</span>
              </div>
            )}
          </div>
        </SettingRow>

        {/* Recognition */}
        <div style={{ padding: "18px 0 0", fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.1em", textTransform: "uppercase" }}>
          OCR Engine & Accuracy
        </div>

        <SettingRow label="Default OCR Engine" hint="TrOCR Large/Base excel at handwritten cursive; BrowserOCR runs offline via WASM.">
          <StyledSelect value={settings.engine} onChange={(v) => update("engine", v)} options={ENGINES} />
        </SettingRow>

        <SettingRow label="Document Language" hint="Supported across backend and WASM OCR engines.">
          <StyledSelect value={settings.language} onChange={(v) => update("language", v)} options={LANGUAGES} />
        </SettingRow>

        <SettingRow label="Preprocessing Mode" hint="Handwriting mode preserves thin strokes and removes shadows.">
          <StyledSelect
            value={settings.preprocessMode}
            onChange={(v) => update("preprocessMode", v)}
            options={PREPROCESS_MODES}
          />
        </SettingRow>

        <SettingRow label="TrOCR Beam Search" hint="Beam size 4 improves accuracy over greedy decoding (1).">
          <div style={{ display: "flex", gap: "8px" }}>
            {[
              { v: 4, label: "Accurate (×4)" },
              { v: 1, label: "Fast (×1)" },
            ].map((opt) => (
              <button
                key={opt.v}
                onClick={() => update("beamSize", opt.v)}
                style={{
                  flex: 1,
                  padding: "9px",
                  borderRadius: "10px",
                  fontWeight: 600,
                  fontSize: "13px",
                  border:
                    settings.beamSize === opt.v
                      ? "1.5px solid rgba(99,102,241,0.6)"
                      : "1px solid var(--border)",
                  background:
                    settings.beamSize === opt.v ? "rgba(99,102,241,0.16)" : "var(--bg-glass)",
                  color: settings.beamSize === opt.v ? "var(--accent-light)" : "var(--text-secondary)",
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </SettingRow>

        <SettingRow label="Contextual Spellcheck" hint="Preserve acronyms & punctuation while fixing misspelled OCR words.">
          <Toggle
            checked={settings.spellCheck}
            onChange={(v) => update("spellCheck", v)}
            label={settings.spellCheck ? "Enabled" : "Disabled"}
          />
        </SettingRow>

        <SettingRow label="GPU Acceleration" hint="Use CUDA/MPS on backend when hardware is available.">
          <Toggle
            checked={settings.gpuMode}
            onChange={(v) => update("gpuMode", v)}
            label={settings.gpuMode ? "Enabled" : "CPU Mode"}
          />
        </SettingRow>

        {/* Optional Vision LLM */}
        <div style={{ padding: "18px 0 0", fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.1em", textTransform: "uppercase" }}>
          Vision LLM (Optional)
        </div>

        <SettingRow label="Vision Provider" hint="Used only when 'Vision LLM' engine is selected.">
          <StyledSelect
            value={settings.visionProvider}
            onChange={(v) => update("visionProvider", v)}
            options={[
              { value: "gemini", label: "Google Gemini Vision" },
              { value: "openai", label: "OpenAI Vision" },
            ]}
          />
        </SettingRow>

        <SettingRow
          label="Session API Key (Optional)"
          hint="Stored only in sessionStorage (cleared when browser tab closes). Leave blank if configured in server .env."
        >
          <div style={{ position: "relative" }}>
            <KeyRound
              size={15}
              style={{
                position: "absolute",
                left: "12px",
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
              }}
            />
            <input
              type="password"
              value={visionKey}
              onChange={(e) => {
                setVisionKey(e.target.value);
                saveVisionApiKey(e.target.value);
                setSaved(true);
                setTimeout(() => setSaved(false), 1800);
              }}
              placeholder="Optional per-session API key"
              style={{
                width: "100%",
                padding: "10px 12px 10px 36px",
                background: "var(--bg-input)",
                border: "1px solid var(--border)",
                borderRadius: "10px",
                color: "var(--text-primary)",
                fontSize: "13px",
                outline: "none",
              }}
            />
          </div>
        </SettingRow>

        {/* Interface */}
        <div style={{ padding: "18px 0 0", fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.1em", textTransform: "uppercase" }}>
          Interface & History
        </div>

        <SettingRow label="Theme" hint="Instantly switch between Dark and Light color schemes.">
          <div style={{ display: "flex", gap: "8px" }}>
            {[
              { id: "dark", label: "Dark", Icon: Moon },
              { id: "light", label: "Light", Icon: Sun },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => update("theme", id)}
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  padding: "10px",
                  borderRadius: "10px",
                  fontWeight: 600,
                  fontSize: "13px",
                  border:
                    settings.theme === id
                      ? "1.5px solid rgba(99,102,241,0.6)"
                      : "1px solid var(--border)",
                  background:
                    settings.theme === id ? "rgba(99,102,241,0.16)" : "var(--bg-glass)",
                  color: settings.theme === id ? "var(--accent-light)" : "var(--text-secondary)",
                }}
              >
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>
        </SettingRow>

        <SettingRow label="Confidence Threshold" hint="Threshold used for quality warnings on the Results view.">
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Minimum target</span>
              <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--accent-light)" }}>
                {settings.confidenceThreshold}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={settings.confidenceThreshold}
              onChange={(e) => update("confidenceThreshold", Number(e.target.value))}
              style={{ width: "100%", accentColor: "#6366f1", cursor: "pointer" }}
            />
          </div>
        </SettingRow>

        <SettingRow label="Auto-save Results" hint="Automatically persist recognized documents to History.">
          <Toggle
            checked={settings.autoSave}
            onChange={(v) => update("autoSave", v)}
            label={settings.autoSave ? "Enabled" : "Disabled"}
          />
        </SettingRow>

        <div style={{ paddingTop: "20px" }}>
          <button
            onClick={() => {
              const reset = saveSettings(defaultSettings);
              setSettings(reset);
              saveVisionApiKey("");
              setVisionKey("");
              window.dispatchEvent(new window.Event("hdrs-theme-change"));
              setSaved(true);
              setTimeout(() => setSaved(false), 1800);
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "9px 18px",
              borderRadius: "9px",
              fontSize: "13px",
              fontWeight: 600,
              background: "rgba(244,63,94,0.1)",
              border: "1px solid rgba(244,63,94,0.28)",
              color: "#f87171",
            }}
          >
            <RotateCcw size={14} /> Reset to Defaults
          </button>
        </div>
      </div>
    </div>
  );
}
