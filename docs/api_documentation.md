# Handwritten Digital Recognition System — API Documentation

Version: **2.0.0**  
Default Base URL: `http://localhost:8000`  
Interactive Docs: `/docs` (Swagger UI) · `/redoc` (ReDoc)

---

## Health & Capabilities

### `GET /health` and `GET /api/v1/health`
Verifies API uptime, live database connectivity (`SELECT 1`), and CUDA GPU availability.

### `GET /api/v1/health/ready`
Returns readiness flags (`api`, `database`, `ocr_engine`) plus installed engine availability.

### `GET /api/v1/engines`
Returns supported engines, supported languages, GPU status, and upload/PDF limits (`max_upload_mb`, `max_pdf_pages`).

---

## Upload

### `POST /api/v1/upload`
Multipart upload (`file`) storing the document under a collision-safe UUID filename inside `data/uploads/`.

Supported extensions: `.jpg`, `.jpeg`, `.png`, `.bmp`, `.tif`, `.tiff`, `.webp`, `.pdf` (up to `25 MB` by default).

---

## Recognition

### `POST /api/v1/recognize`
Processes an image (EXIF auto-oriented) or multi-page PDF (up to `max_pages`) and returns extracted text plus bounding boxes.

**Multipart Form Fields**
| Field | Type | Default | Description |
|---|---|---|---|
| `file` | File | Required | Image or PDF file |
| `engine` | string | `TrOCR` | `TrOCR`, `trocr-large`, `trocr-printed`, `EasyOCR`, `PaddleOCR`, `Tesseract`, `vision_llm`, `auto` |
| `language` | string | `English` | `English`, `Hindi`, `French`, `Spanish`, `German`, `Arabic`, `Chinese` |
| `gpu` | bool | `false` | Enable CUDA/MPS acceleration if available |
| `auto_save` | bool | `true` | Save result into SQLite/PostgreSQL history |
| `beam_size` | int | `4` | Beam width for TrOCR generation (`1` for greedy speed, `4` for accuracy) |
| `spell_check` | bool | `true` | Apply punctuation- & acronym-safe spell correction |
| `preprocess_mode` | string | `handwriting` | `handwriting`, `printed`, or `light` |
| `model_variant` | string | `null` | Custom Hugging Face model or Vision LLM model override |
| `vision_provider` | string | `null` | `gemini` or `openai` (for `vision_llm` engine) |
| `api_key` | string | `null` | Optional per-request Vision LLM key (never stored) |
| `max_pages` | int | `10` | Max PDF pages to render and OCR |

**Response (`OCRResponse`)**
```json
{
  "id": 12,
  "filename": "lecture_notes.png",
  "extracted_text": "Vision Transformers for OCR\nSplit at density valleys.",
  "raw_text": "Vision Transformers for OCR\nSplit at density valeys.",
  "confidence": 92.4,
  "engine": "TrOCR",
  "model_variant": "microsoft/trocr-base-handwritten",
  "processing_time": 1.842,
  "language": "English",
  "page_count": 1,
  "detections": 2,
  "boxes": [
    {
      "line_number": 1,
      "x": 42,
      "y": 36,
      "width": 410,
      "height": 44,
      "text": "Vision Transformers for OCR",
      "raw_text": "Vision Transformers for OCR",
      "confidence": 94.1
    }
  ],
  "lines": []
}
```

---

## History

- `GET /api/v1/history?q=&skip=0&limit=100` — List or search saved recognition results newest-first.
- `GET /api/v1/history/{history_id}` — Fetch one history item by ID.
- `POST /api/v1/history/save` — Save a client-generated OCR result (e.g., from Browser OCR).
- `PATCH /api/v1/history/{history_id}` — Update `extracted_text` after user edits (`{"extracted_text": "..."}`).
- `DELETE /api/v1/history/{history_id}` — Delete a single entry.
- `DELETE /api/v1/history` — Clear all saved history entries.

---

## Export

All export endpoints accept JSON body:
```json
{
  "filename": "notes.png",
  "text": "Recognized text...",
  "confidence": 92.4,
  "engine": "TrOCR",
  "language": "English"
}
```

- `POST /api/v1/export/pdf` — Styled ReportLab PDF report
- `POST /api/v1/export/docx` — Microsoft Word DOCX document
- `POST /api/v1/export/txt` — Plain UTF-8 text report
- `POST /api/v1/export/md` — Markdown document
- `POST /api/v1/export/json` — Structured JSON with word/line counts
