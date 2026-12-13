---
name: handwritten-ocr
description: >-
  Transcribes handwritten notes, cursive pages, whiteboard or camera photos,
  and multi-page PDFs into clean, spell-checked digital text with line-level
  bounding boxes, calibrated confidence scores, and multi-format exports (PDF,
  DOCX, Markdown, TXT, JSON). Combines EXIF auto-orientation, shadow removal,
  deskewing, and vertical center-density valley line segmentation with TrOCR,
  EasyOCR, PaddleOCR, Tesseract, or optional Vision LLMs via a unified CLI or
  FastAPI service. Use whenever the user asks to read or digitize handwriting,
  extract text from scanned notes, receipts, forms, or PDFs, enhance scan
  legibility, batch-OCR a folder, or run the HDRS pipeline headlessly.
---

# Handwritten & Document OCR (`handwritten-ocr`)

Convert messy real-world handwriting, skewed smartphone photos, and multi-page PDFs into accurate, structured text and polished exports using the Handwritten Digital Recognition System (HDRS v2.0).

## When to Use This Skill

- **Handwritten notes & cursive text:** Notebook pages, study sheets, diaries, assignments, or whiteboard photos.
- **Multi-page PDFs & scans:** Render and transcribe PDFs up to `MAX_PDF_PAGES` with page markers and line confidence scores.
- **Image cleanup for OCR:** Automatically fix EXIF phone rotation, uneven lighting/shadows, and tilted margins before recognition.
- **Batch folder digitization & export:** Transcribe directories of images/PDFs into Markdown, DOCX, PDF, TXT, or JSON.
- **Live web demo / API:** Launch or connect to the HDRS FastAPI server or browser WASM fallback.

## Quick Start

Always run the bundled CLI (`scripts/ocr_cli.py`), directing outputs to files so large transcripts stay clean:

```powershell
# 1. Check backend server health or local HDRS repository availability
python "<skill-dir>/scripts/ocr_cli.py" status --output ocr_status.json

# 2. Transcribe handwritten notes (auto-selects API if running, else local HDRS repo)
python "<skill-dir>/scripts/ocr_cli.py" recognize "notes.jpg" --engine TrOCR --beam-size 4 --output result.json --text-output notes.md

# 3. Export JSON result to Word / PDF / Markdown / TXT
python "<skill-dir>/scripts/ocr_cli.py" export result.json --format docx --output notes.docx
```

## Choosing the Right Engine

| Scenario | Recommended `--engine` | Key Flags |
|---|---|---|
| Cursive or neat English handwriting | `TrOCR` or `trocr-large` | `--beam-size 4 --preprocess handwriting` |
| Multilingual / mixed printed & handwritten | `EasyOCR` or `PaddleOCR` | `--language Hindi` (or `en/fr/de/es/ar/zh`) |
| Crisp printed scans & receipts | `Tesseract` | `--preprocess printed` |
| Complex tables, diagrams, messy cursive | `vision_llm` | Set `GEMINI_API_KEY` or `OPENAI_API_KEY` |
| Automatic best locally installed option | `auto` | Picks strongest available engine |

For engine benchmarks, preprocessing details, and decoding tuning, read [references/engines-and-tuning.md](references/engines-and-tuning.md).

## Workflow

1. **Inspect Environment (`status`):** Run `ocr_cli.py status` to verify whether an HDRS API (`http://localhost:8000` or `HDRS_API_URL`) is online or where the local HDRS codebase lives (`--repo` or `HDRS_REPO_PATH`).
2. **Preprocess if Needed (`preprocess`):** For badly shadowed or rotated photos, run `preprocess` or keep default `--preprocess handwriting` (EXIF transpose, shadow removal, dark-ink deskew, CLAHE).
3. **Transcribe (`recognize` or `batch`):** Execute OCR with `--output` to capture full JSON (`text`, `raw_text`, `confidence`, `boxes`, `lines`) and inspect `--text-output` directly.
4. **Verify & Deliver (`export`):** Check `confidence` and `raw_text` vs `text`; warn if confidence falls below `75%`, then export to `.md`, `.docx`, `.pdf`, `.txt`, or `.json`.

## CLI Command Reference

- `status` — Checks API health, available engines, GPU status, and local HDRS repo path.
- `recognize <input>` — Transcribes a single image or multi-page PDF (`--mode auto|api|local`).
- `batch <dir>` — Processes up to `--limit <N>` matching files in a directory (`--glob "*.png"`).
- `preprocess <image>` — Saves shadow-removed, deskewed image for inspection.
- `export <json_or_txt>` — Converts OCR results to `pdf`, `docx`, `md`, `txt`, or `json`.

Full worked invocations and JSON schemas: [examples/sample-usage.md](examples/sample-usage.md) · Server & API guide: [references/api-and-deployment.md](references/api-and-deployment.md).

## Common Mistakes

- **Sending full-page handwriting directly to TrOCR without line segmentation:** Always route via HDRS `TrOCREngine` (`ocr_cli.py recognize`) so vertical center-density valleys split lines cleanly instead of hallucinating `o o o o`.
- **Ignoring phone EXIF orientation or harsh shadows:** Keep `--preprocess handwriting` enabled on camera captures so rotated notes upright cleanly and shadows are whitened.
- **Expecting GitHub Pages static site to run PyTorch:** Static Pages uses client-side `tesseract.js` WASM OCR; point Settings → Backend API URL to a local/hosted FastAPI server for TrOCR or multi-page PDFs.
