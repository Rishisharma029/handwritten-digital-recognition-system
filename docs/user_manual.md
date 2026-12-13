# User Manual — Handwritten Digital Recognition System (HDRS v2.0)

## Getting Started

- **Live Web App:** Works directly in-browser on GitHub Pages using WebAssembly OCR (`Browser OCR`), or connects to any running FastAPI backend configured under **Settings → Backend API URL**.
- **Local Development:** Start FastAPI (`http://localhost:8000`) and Vite (`http://localhost:5173`).

## Input Methods (Upload Page)

1. **Drag & Drop / File Picker:** Select single or multiple images (`JPG`, `PNG`, `BMP`, `TIFF`, `WEBP`) or multi-page `PDF` documents (up to 25 MB).
2. **Paste Image (`Ctrl+V`):** Paste screenshots or copied photos directly anywhere on the Upload page.
3. **Camera Scan:** Click **Camera Scan** to photograph handwritten notes with a webcam or mobile camera.
4. **Built-in Sample Notes:** Test immediately with one-click synthetic notebook pages.

## Choosing an OCR Engine

- **TrOCR Base / Large:** Best for multi-line cursive handwriting when connected to the FastAPI backend.
- **EasyOCR:** Strong multilingual & mixed scene-text recognizer.
- **PaddleOCR:** Reliable structured layout and printed/handwritten hybrid OCR.
- **Tesseract OCR:** Fast printed scan transcription.
- **Vision LLM (Gemini / OpenAI):** Optional cloud multimodal transcription for complex layouts, tables, or difficult cursive (requires an API key in `.env` or per-session in **Settings**).
- **Browser OCR (WASM):** Runs 100% client-side in WebAssembly; ideal when no backend server is running.

## Inspecting, Editing & Exporting Results

- **Bounding Box Inspector:** Hover or click highlighted boxes on the source image to jump to the corresponding line.
- **Edit & Save:** Modify any word in **Edit Text** and click **Save** to update History.
- **Raw vs Cleaned:** Compare unedited model output against spell-checked text.
- **Exports:** Download results as **PDF**, **DOCX**, **TXT**, **Markdown (.md)**, or **JSON**. (`TXT`, `Markdown`, and `JSON` also export directly in-browser when offline.)
