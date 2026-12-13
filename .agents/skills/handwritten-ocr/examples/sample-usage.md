# Handwritten OCR Examples

## 1. Check Status Before Running OCR

```powershell
python "<skill-dir>/scripts/ocr_cli.py" status --output status.json
```

If `api_online` is `true`, `recognize` defaults to FastAPI automatically. If `false` and `local_repo` is found, `recognize` automatically invokes the local HDRS engine pipeline using `.venv`.

## 2. Transcribe a Multi-Page Handwritten PDF

```powershell
python "<skill-dir>/scripts/ocr_cli.py" recognize "lecture_notes.pdf" `
  --engine TrOCR `
  --beam-size 4 `
  --max-pages 5 `
  --output result.json `
  --text-output lecture_notes.md
```

Sample `result.json` fields:

```json
{
  "filename": "lecture_notes.pdf",
  "extracted_text": "--- Page 1 ---\nVision Transformers for OCR\nSplit at density valleys.",
  "raw_text": "--- Page 1 ---\nVision Transformers for OCR\nSplit at density valeys.",
  "confidence": 91.8,
  "engine": "TrOCR",
  "model_variant": "microsoft/trocr-base-handwritten",
  "processing_time": 2.415,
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
      "confidence": 93.4
    }
  ]
}
```

## 3. Clean Up a Dark Camera Photo Before Inspection

```powershell
python "<skill-dir>/scripts/ocr_cli.py" preprocess "dark_notebook.jpg" --mode handwriting --output cleaned_notebook.png
```

## 4. Batch Process a Folder and Export a Word Report

```powershell
python "<skill-dir>/scripts/ocr_cli.py" batch "./scans" --glob "*.png" --limit 20 --output-dir "./ocr_out" --output "./ocr_out/manifest.json"
python "<skill-dir>/scripts/ocr_cli.py" export "./ocr_out/page1.ocr.json" --format docx --output "./ocr_out/page1.docx"
```
