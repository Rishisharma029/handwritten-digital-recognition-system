# System Architecture (v2.0)

## High-Level Overview

HDRS separates recognition concerns across three layers:

1. **Presentation Layer (`frontend/`)** — React 18 + Vite 7 SPA with Dark/Light CSS design tokens, batch file queue, webcam capture, clipboard paste, interactive bounding-box overlay, inline transcript editor, and client-side `tesseract.js` WebAssembly OCR fallback for offline/static GitHub Pages usage.
2. **API & Persistence Layer (`backend/api/`, `backend/database/`)** — FastAPI routers with SQLAlchemy 2.0 ORM (SQLite by default, PostgreSQL 16 supported via `DATABASE_URL` with automatic idempotent schema migrations).
3. **Computer Vision & OCR Layer (`backend/ocr/`, `backend/utils/`)** — EXIF-aware image & multi-page PDF loading, shadow removal, dark-ink angle deskewing, CLAHE contrast enhancement, CRAFT/projection line segmentation, batched TrOCR decoding with log-probability transition scores, EasyOCR, PaddleOCR, Tesseract, and optional Vision LLMs.

## Recognition Flow

```text
Upload / Camera / Sample Note
          │
          ▼
   Backend Reachable?
     ├── No  ──► Tesseract.js WASM (Browser) ──► localStorage History
     └── Yes ──► FastAPI /api/v1/recognize
                     │
                     ▼
          EXIF Transpose & PDF Page Render
                     │
                     ▼
        Shadow Removal + Deskew + CLAHE
                     │
                     ▼
     Line Segmentation (CRAFT Valleys / Projection)
                     │
                     ▼
     OCR Engine (TrOCR / EasyOCR / Paddle / Tesseract / Vision LLM)
                     │
                     ▼
     Line-Preserving Postprocessing + Calibrated Confidence
                     │
                     ▼
        SQLite / PostgreSQL + PDF / DOCX / MD / TXT / JSON Export
```
