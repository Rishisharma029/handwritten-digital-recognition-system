# 🖊️ Handwritten Digital Recognition System (HDRS v2.0)

[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg?style=flat&logo=fastapi)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/Frontend-React%2018-61DAFB.svg?style=flat&logo=react)](https://react.dev)
[![PyTorch](https://img.shields.io/badge/DL-PyTorch-EE4C2C.svg?style=flat&logo=pytorch)](https://pytorch.org)
[![HuggingFace](https://img.shields.io/badge/%F0%9F%A4%97-Hugging%20Face-orange.svg)](https://huggingface.co/microsoft/trocr-base-handwritten)
[![Vite](https://img.shields.io/badge/Build-Vite-646CFF.svg?style=flat&logo=vite)](https://vitejs.dev)
[![Live Demo](https://img.shields.io/badge/Live-GitHub%20Pages-success.svg)](https://rishisharma029.github.io/handwritten-digital-recognition-system/)

An AI-powered, full-stack Optical Character Recognition (OCR) platform engineered to convert handwritten notes, cursive documents, multi-page PDFs, camera captures, and printed scans into editable, searchable, and exportable digital text.

**Version 2.0** adds batched TrOCR decoding with calibrated token-probability confidence scores, EXIF auto-orientation, morphological shadow removal, multi-page PDF support, optional Vision LLM integration (Gemini / OpenAI), interactive line bounding-box inspection, Dark/Light themes, and a zero-server **In-Browser WebAssembly OCR fallback (`tesseract.js`)** so the live GitHub Pages app works standalone out of the box.

---

## 🗺️ System Architecture

```mermaid
graph TD
    User[React 18 + Vite UI] -->|Online Backend| API[FastAPI /api/v1/recognize]
    User -->|Offline / GitHub Pages| WASM[Tesseract.js WASM Browser OCR]
    API -->|1. Sanitize & Validate| Val[Validators]
    API -->|2. EXIF Transpose & Multi-Page PDF| Loader[Image & PDF Loader]
    Loader -->|3. Shadow Removal & Deskew| Pre[CV Preprocessing]
    Pre -->|4. Select Engine| Mgr[Engine Manager]
    Mgr --> TrOCR[TrOCR Base / Large + Line Segmenter]
    Mgr --> Easy[EasyOCR Engine]
    Mgr --> Paddle[PaddleOCR v2/v3 Engine]
    Mgr --> Tess[Tesseract Engine]
    Mgr --> VLM[Vision LLM - Gemini / OpenAI]
    TrOCR & Easy & Paddle & Tess & VLM -->|5. Hyphen Merge & Spellcheck| Post[Postprocessing & Confidence]
    Post -->|6. Persist Metadata & Text| DB[(SQLite / PostgreSQL)]
    Post -->|7. Boxes + Raw + Clean JSON| User
    User -->|8. Export Report| Export[PDF / DOCX / MD / TXT / JSON]
```

---

## 🧬 Dual-Stage Line Segmentation Pipeline

Microsoft's `trocr-base-handwritten` and `trocr-large-handwritten` models are trained on single text lines. Feeding an unsegmented full page causes attention drift and repetitive hallucinations (`o o o o`). HDRS solves this with a two-stage pipeline:

```mermaid
graph TD
    Img[Deskewed High-Res Page] -->|Stage 1| Craft[EasyOCR CRAFT Word Detector]
    Craft -->|Filter conf >= 0.11| Centers[Compute Word Center-Y & Median Height]
    Centers -->|Adaptive Gaussian Smooth| Valleys[Split at Local Density Valleys]
    Img -->|Stage 2 Fallback| Proj[Horizontal Ink-Projection Profile]
    Valleys & Proj -->|Crop Original Image + Padding| Crops[High-Res Line Strips]
    Crops -->|Morphological Shadow Removal + CLAHE| CleanLines[Preprocessed Line Crops]
    CleanLines -->|Batched Beam Search num_beams=4| Gen[TrOCR Batched Generation]
    Gen -->|Transition Scores exp mean logprob| Conf[Calibrated Confidence + Text]
```

### Key Advances in v2.0
1. **Batched Inference & Beam Search**: Processes line strips in batches (`batch_size=8`) with configurable beam search (`num_beams=4`) and `no_repeat_ngram_size=3`.
2. **Calibrated Sequence Confidence**: Replaces static placeholder scores with `compute_transition_scores` geometric-mean token probabilities combined with lexical hallucination penalties.
3. **EXIF & Shadow Correction**: Automatically fixes rotated smartphone photos via `ImageOps.exif_transpose` and eliminates uneven shadows via morphological paper-background division.
4. **Multi-Page PDF Pipeline**: Renders and transcribes multi-page PDFs (configurable via `MAX_PDF_PAGES`) rather than stopping at page 1.
5. **Interactive Frontend Inspector**: Displays clickable/hoverable bounding boxes directly on the uploaded scan, offers Raw vs. Cleaned comparison, inline text editing persisted via `PATCH /api/v1/history/{id}`, webcam capture, clipboard paste (`Ctrl+V`), batch queues, and built-in synthetic sample notes.

---

## 🗂️ Project Directory Structure

```text
handwritten-digital-recognition-system/
├── .agents/
│   └── skills/
│       └── handwritten-ocr/      # Portable Agent Skill (npx skills add ready)
├── .github/
│   └── workflows/
│       ├── ci.yml                # Backend pytest & frontend ESLint/Vite CI
│       └── deploy.yml            # GitHub Pages automatic deployment
├── backend/
│   ├── api/
│   │   ├── export.py             # PDF, DOCX, TXT, JSON & Markdown export endpoints
│   │   ├── health.py             # /health, /api/v1/health/ready & /api/v1/engines
│   │   ├── history.py            # History list, search, PATCH edit, delete endpoints
│   │   ├── recognize.py          # Multi-engine & multi-page recognition endpoint
│   │   └── upload.py             # Collision-safe document upload router
│   ├── database/
│   │   ├── crud.py               # Atomic Document + OCRHistory CRUD helpers
│   │   ├── database.py           # SQLite / PostgreSQL engine & safe migrations
│   │   └── models.py             # SQLAlchemy Document & OCRHistory models
│   ├── exports/                  # XML-safe PDF, DOCX, TXT, JSON & Markdown exporters
│   ├── ocr/
│   │   ├── base.py               # Shared polygon-to-rect & reading-order line grouper
│   │   ├── confidence.py         # Model probability + repetition-penalty scorer
│   │   ├── engine_manager.py     # Lazy multi-engine orchestrator & page aggregator
│   │   ├── easyocr_engine.py     # EasyOCR adapter
│   │   ├── paddle_engine.py      # PaddleOCR v2/v3 compatible adapter
│   │   ├── pipeline.py           # High-level OCRPipeline API
│   │   ├── postprocessing.py     # Line-preserving cleaner & acronym-safe spellcheck
│   │   ├── preprocessing.py      # Shadow removal, dark-ink deskew, CLAHE & threshold
│   │   ├── tesseract_engine.py   # Tesseract line-grouped adapter
│   │   ├── trocr.py              # Batched TrOCR + valley/projection segmentation
│   │   └── vision_llm_engine.py  # Optional Gemini / OpenAI Vision OCR adapter
│   ├── tests/                    # Automated pytest unit & API integration tests
│   ├── utils/                    # Constants, EXIF/PDF loader, logger, validators
│   └── app.py                    # FastAPI lifespan & router configuration
├── frontend/
│   ├── public/                   # 404 SPA handler, robots.txt, sitemap.xml
│   ├── src/
│   │   ├── components/           # Navbar, Sidebar, BoundingBoxOverlay, CameraModal, etc.
│   │   ├── pages/                # Home, Upload, Results, History, Settings, About
│   │   ├── services/             # Dynamic API client, Tesseract.js WASM OCR, Export
│   │   └── utils/                # Dual-theme settings store & sample note generator
│   ├── eslint.config.js          # ESLint 9 flat configuration
│   └── vite.config.js            # Vite 7 config with GH Pages base handling
├── docs/                         # API reference, architecture & user manual
├── .env.example                  # Backend configuration template
├── Dockerfile                    # Production Python 3.11 container
├── docker-compose.yml            # FastAPI + PostgreSQL 16 compose stack
├── LICENSE                       # MIT License
├── CONTRIBUTING.md               # Contribution guide
└── requirements.txt              # Python dependencies
```

---

## ⚙️ Local Installation & Running

### Prerequisites
- **Python 3.11+**
- **Node.js 20+** (with npm)
- **Tesseract OCR** (optional, for the backend Tesseract engine)

### 1. Backend (FastAPI)
```bash
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env  # Optional: configure PostgreSQL, offline mode, or Vision LLM keys
python -m uvicorn backend.app:app --port 8000 --reload
```
Backend API docs will be available at `http://127.0.0.1:8000/docs`.

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### 3. Docker Compose (FastAPI + PostgreSQL 16)
```bash
docker compose up --build
```

---

## 🧪 Running Tests & Linting

### Backend Tests
```bash
pytest -v backend/tests
```

### Frontend Lint & Build
```bash
cd frontend
npm run lint
npm run build
```

---

## 🚀 Speeding Up Startup: Offline Mode

Once `microsoft/trocr-base-handwritten` is cached locally, set `HF_HUB_OFFLINE=1` in `.env` to bypass Hugging Face Hub version checks and load models in under 2 seconds.

---

## 🤖 Use as an AI Agent Skill

HDRS includes a portable, audited Agent Skill (`handwritten-ocr`) in [`.agents/skills/handwritten-ocr/`](.agents/skills/handwritten-ocr/SKILL.md) compatible with **Antigravity**, **Claude Code**, **Cursor**, **Codex**, and the open Agent Skills CLI:

```bash
npx skills add Rishisharma029/handwritten-digital-recognition-system
```

Once installed, your AI assistant can automatically transcribe handwritten notes, clean dark/rotated scans, run batch folder OCR, and export to PDF, DOCX, Markdown, TXT, or JSON via [`scripts/ocr_cli.py`](.agents/skills/handwritten-ocr/scripts/ocr_cli.py).

---

## 🤝 Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## 📄 License

Licensed under the [MIT License](LICENSE).
