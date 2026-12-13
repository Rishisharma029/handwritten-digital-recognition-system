import { createWorker } from "tesseract.js";

const TESS_LANG_MAP = {
  English: "eng",
  Hindi: "hin",
  French: "fra",
  Spanish: "spa",
  German: "deu",
  Arabic: "ara",
  Chinese: "chi_sim",
};

/**
 * Run OCR directly in the user's browser via Tesseract.js WebAssembly.
 * Enables live OCR on GitHub Pages even without a Python backend server.
 */
export async function recognizeInBrowser(file, language = "English", onProgress = null) {
  if (!file) throw new Error("No file selected.");
  if (file.name?.toLowerCase().endsWith(".pdf")) {
    throw new Error(
      "PDF files require the FastAPI backend. Please upload an image (PNG/JPG/WEBP) for Browser OCR, or start/connect the backend in Settings."
    );
  }

  const startTime = Date.now();
  const langCode = TESS_LANG_MAP[language] || "eng";

  const worker = await createWorker(langCode, 1, {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number" && onProgress) {
        onProgress(Math.max(10, Math.round(m.progress * 100)));
      } else if (m.status && onProgress) {
        onProgress(20);
      }
    },
  });

  try {
    const { data } = await worker.recognize(file, {}, { blocks: true });
    const elapsed = Number(((Date.now() - startTime) / 1000).toFixed(3));
    const linesOut = [];

    if (Array.isArray(data.blocks)) {
      let lineCounter = 1;
      for (const block of data.blocks) {
        for (const para of block.paragraphs || []) {
          for (const line of para.lines || []) {
            const text = (line.text || "").trim();
            if (!text) continue;
            const bbox = line.bbox || { x0: 0, y0: 0, x1: 10, y1: 10 };
            linesOut.push({
              line_number: lineCounter++,
              x: Math.round(bbox.x0 || 0),
              y: Math.round(bbox.y0 || 0),
              width: Math.max(1, Math.round((bbox.x1 || 10) - (bbox.x0 || 0))),
              height: Math.max(1, Math.round((bbox.y1 || 10) - (bbox.y0 || 0))),
              text,
              raw_text: text,
              confidence: Number((line.confidence ?? data.confidence ?? 0).toFixed(2)),
            });
          }
        }
      }
    }

    const cleanText = (data.text || "").trim();
    return {
      filename: file.name || "browser_capture.png",
      extracted_text: cleanText || "No text detected in the uploaded image.",
      raw_text: cleanText,
      confidence: Number((data.confidence || 0).toFixed(2)),
      engine: "Browser OCR (WASM)",
      model_variant: `tesseract.js (${langCode})`,
      processing_time: elapsed,
      language,
      page_count: 1,
      detections: linesOut.length,
      boxes: linesOut,
      lines: linesOut,
      isBrowserOcr: true,
    };
  } finally {
    await worker.terminate();
  }
}
