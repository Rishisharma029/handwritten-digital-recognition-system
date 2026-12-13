import {
  exportDOCX,
  exportJSON,
  exportMD,
  exportPDF,
  exportTXT,
} from "./api";

const downloadFile = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};

const stripExt = (name = "ocr_result") => name.replace(/\.[^.]+$/, "") || "ocr_result";

const buildLocalTxt = (data) =>
  [
    "============================================================",
    "OCR RESULT DOCUMENT",
    "============================================================",
    `Original File: ${data.filename}`,
    `OCR Engine: ${data.engine}`,
    `Language: ${data.language}`,
    `Confidence: ${Number(data.confidence || 0).toFixed(2)}%`,
    `Exported: ${new Date().toLocaleString()}`,
    "------------------------------------------------------------",
    "",
    data.text || "",
  ].join("\n");

const buildLocalMd = (data) =>
  [
    `# OCR Result — ${data.filename}`,
    "",
    "| Field | Value |",
    "|---|---|",
    `| **Engine** | ${data.engine} |`,
    `| **Language** | ${data.language} |`,
    `| **Confidence** | ${Number(data.confidence || 0).toFixed(2)}% |`,
    "",
    "## Recognized Text",
    "",
    data.text || "_No text detected._",
    "",
  ].join("\n");

const buildLocalJson = (data) =>
  JSON.stringify(
    {
      filename: data.filename,
      engine: data.engine,
      language: data.language,
      confidence: data.confidence,
      timestamp: new Date().toISOString(),
      text: data.text,
    },
    null,
    2
  );

export const exportToPDF = async (data, filename) => {
  const target = filename || `${stripExt(data.filename)}.pdf`;
  const response = await exportPDF(data);
  downloadFile(response.data, target);
  return response.data;
};

export const exportToDocx = async (data, filename) => {
  const target = filename || `${stripExt(data.filename)}.docx`;
  const response = await exportDOCX(data);
  downloadFile(response.data, target);
  return response.data;
};

export const exportToTxt = async (data, filename) => {
  const target = filename || `${stripExt(data.filename)}.txt`;
  try {
    const response = await exportTXT(data);
    downloadFile(response.data, target);
    return response.data;
  } catch {
    const blob = new Blob([buildLocalTxt(data)], { type: "text/plain;charset=utf-8" });
    downloadFile(blob, target);
    return blob;
  }
};

export const exportToJson = async (data, filename) => {
  const target = filename || `${stripExt(data.filename)}.json`;
  try {
    const response = await exportJSON(data);
    downloadFile(response.data, target);
    return response.data;
  } catch {
    const blob = new Blob([buildLocalJson(data)], { type: "application/json;charset=utf-8" });
    downloadFile(blob, target);
    return blob;
  }
};

export const exportToMarkdown = async (data, filename) => {
  const target = filename || `${stripExt(data.filename)}.md`;
  try {
    const response = await exportMD(data);
    downloadFile(response.data, target);
    return response.data;
  } catch {
    const blob = new Blob([buildLocalMd(data)], { type: "text/markdown;charset=utf-8" });
    downloadFile(blob, target);
    return blob;
  }
};

export const prepareExportData = (result, customFilename = null) => ({
  filename: customFilename || result.filename || "ocr_result",
  text: result.text || result.extracted_text || "",
  confidence: result.confidence || 0,
  engine: result.engine || "TrOCR",
  language: result.language || "English",
});
