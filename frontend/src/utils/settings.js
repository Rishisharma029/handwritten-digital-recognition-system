const SETTINGS_KEY = "hdrs-settings";
const VISION_KEY_STORAGE = "hdrs-vision-api-key";
const ACTIVE_RESULT_KEY = "hdrs-active-result";
const LOCAL_HISTORY_KEY = "hdrs-local-history";

export const DEFAULT_API_ROOT =
  import.meta.env.VITE_API_ROOT_URL || "http://localhost:8000";

export const defaultSettings = {
  apiRootUrl: DEFAULT_API_ROOT,
  engine: "TrOCR",
  language: "English",
  gpuMode: false,
  beamSize: 4,
  spellCheck: true,
  preprocessMode: "handwriting",
  visionProvider: "gemini",
  confidenceThreshold: 75,
  theme: "light",
  autoSave: true,
};

export const applyTheme = (theme) => {
  const resolved = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = resolved;
  return resolved;
};

export const loadSettings = () => {
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (!stored) return { ...defaultSettings };
    return { ...defaultSettings, ...JSON.parse(stored) };
  } catch {
    return { ...defaultSettings };
  }
};

export const saveSettings = (settings) => {
  const merged = { ...defaultSettings, ...settings };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
  applyTheme(merged.theme);
  return merged;
};

// Keep optional Vision API key ephemeral in sessionStorage only
export const loadVisionApiKey = () => {
  try {
    return sessionStorage.getItem(VISION_KEY_STORAGE) || "";
  } catch {
    return "";
  }
};

export const saveVisionApiKey = (key) => {
  try {
    if (!key) sessionStorage.removeItem(VISION_KEY_STORAGE);
    else sessionStorage.setItem(VISION_KEY_STORAGE, key);
  } catch {
    // ignore storage errors
  }
};

export const saveActiveResult = (result) => {
  try {
    if (!result) return;
    sessionStorage.setItem(ACTIVE_RESULT_KEY, JSON.stringify(result));
  } catch {
    // ignore quota limits if preview data URL is large
    try {
      const stripped = { ...result, previewUrl: undefined };
      sessionStorage.setItem(ACTIVE_RESULT_KEY, JSON.stringify(stripped));
    } catch {
      // ignore
    }
  }
};

export const loadActiveResult = () => {
  try {
    const raw = sessionStorage.getItem(ACTIVE_RESULT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

// Offline / GitHub Pages local history store
export const loadLocalHistory = () => {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const saveLocalHistoryItem = (item) => {
  const list = loadLocalHistory();
  const id = item.id || `local-${Date.now()}`;
  const entry = {
    ...item,
    id,
    isLocal: true,
    created_at: item.created_at || new Date().toISOString(),
  };
  const next = [entry, ...list.filter((x) => x.id !== id)].slice(0, 50);
  localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(next));
  return entry;
};

export const updateLocalHistoryItem = (id, extractedText) => {
  const list = loadLocalHistory().map((item) =>
    item.id === id ? { ...item, text: extractedText, extracted_text: extractedText } : item
  );
  localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(list));
  return list.find((item) => item.id === id) || null;
};

export const deleteLocalHistoryItem = (id) => {
  const list = loadLocalHistory().filter((item) => item.id !== id);
  localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(list));
};

export const clearLocalHistory = () => {
  localStorage.removeItem(LOCAL_HISTORY_KEY);
};

export default loadSettings;
