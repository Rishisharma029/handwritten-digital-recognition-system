import axios from "axios";
import { DEFAULT_API_ROOT, loadSettings } from "../utils/settings";

export const getApiRootUrl = () => {
  const configured = loadSettings().apiRootUrl;
  const raw = (configured || DEFAULT_API_ROOT).trim();
  return raw.replace(/\/+$/, "");
};

export const getApiBaseUrl = () =>
  import.meta.env.VITE_API_URL || `${getApiRootUrl()}/api/v1`;

const getRecognizeTimeout = (engine = "EasyOCR") => {
  const normalized = (engine || "").toLowerCase();
  if (normalized.includes("trocr")) return 180000;
  if (normalized.includes("vision")) return 90000;
  return 90000;
};

const api = axios.create({
  timeout: 60000,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use(
  (config) => {
    config.baseURL = getApiBaseUrl();
    return config;
  },
  (error) => Promise.reject(error)
);

export const uploadFile = (formData, config = {}) =>
  api.post("/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    ...config,
  });

export const recognizeDocument = (formData, config = {}) => {
  const { engine = "TrOCR", ...restConfig } = config;
  return api.post("/recognize", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: getRecognizeTimeout(engine),
    ...restConfig,
  });
};

export const getHistory = (q = "") =>
  api.get("/history", { params: q ? { q } : undefined });
export const getHistoryById = (id) => api.get(`/history/${id}`);
export const saveHistory = (payload) => api.post("/history/save", payload);
export const updateHistory = (id, extractedText) =>
  api.patch(`/history/${id}`, { extracted_text: extractedText });
export const deleteHistory = (id) => api.delete(`/history/${id}`);
export const clearHistory = () => api.delete("/history");

export const exportPDF = (data) =>
  api.post("/export/pdf", data, { responseType: "blob" });
export const exportDOCX = (data) =>
  api.post("/export/docx", data, { responseType: "blob" });
export const exportTXT = (data) =>
  api.post("/export/txt", data, { responseType: "blob" });
export const exportJSON = (data) =>
  api.post("/export/json", data, { responseType: "blob" });
export const exportMD = (data) =>
  api.post("/export/md", data, { responseType: "blob" });

export const health = (customRoot = null) => {
  const root = (customRoot || getApiRootUrl()).replace(/\/+$/, "");
  return axios.get(`${root}/health`, { timeout: 5000 });
};

export const getCapabilities = () => api.get("/engines", { timeout: 5000 });

export default api;
