# OCR Engines, Preprocessing & Accuracy Tuning

## Engine Comparison

| Engine | Best Use Case | Speed (CPU) | Handwriting Quality | Notes |
|---|---|---|---|---|
| `TrOCR` (`microsoft/trocr-base-handwritten`) | General cursive & student notes | Moderate | Very High | Batched (`batch_size=8`), valley + projection line segmentation |
| `trocr-large` (`microsoft/trocr-large-handwritten`) | Difficult cursive, small scans | Slower | Highest local | Pass `--engine trocr-large --beam-size 4` |
| `EasyOCR` | Non-English scripts, signs, mixed text | Fast–Mod | Moderate | Uses CRAFT + CRNN; supports Hindi, Arabic, Chinese |
| `PaddleOCR` | Structured forms, receipts, multi-language | Fast | Moderate–High | Supports PaddleOCR v2 and v3+ |
| `Tesseract` | Clean printed PDFs/books | Very Fast | Poor on cursive | Best with `--preprocess printed` |
| `vision_llm` | Complex layouts, tables, messy ink | API-bound | Highest overall | Requires `GEMINI_API_KEY` or `OPENAI_API_KEY` |

## Line Segmentation Architecture (`TrOCR`)

`microsoft/trocr-*` models expect single-line images (~384px height). HDRS prevents multi-line collapse using a two-stage pipeline:
1. **Primary (Center-Density Valleys):** Detects word polygons at `1000px` height via EasyOCR CRAFT, discards confidence `< 0.11`, projects word center-Y coordinates into a 1D histogram smoothed with an adaptive Gaussian kernel (`sigma = clip(median_word_h * 0.35, 6, 18)`), splits lines at local minima, crops from original high-res pixels with 8px padding.
2. **Fallback (Horizontal Ink Projection):** When CRAFT returns zero boxes or EasyOCR is uninstalled, computes adaptive binary ink density per row and slices non-empty line bands cleanly.

## Preprocessing Modes

- `handwriting` (default): EXIF auto-orientation -> morphological shadow/lighting division -> dark-ink `minAreaRect` deskew (clamped `0.4°..15°` with white fill) -> bilateral denoise -> CLAHE (`clipLimit=2.0`). Avoids harsh binarization that breaks thin cursive loops.
- `printed`: Adds adaptive Gaussian thresholding (`block=15, C=8`) + unsharp masking — ideal for Tesseract on sharp typed documents.
- `light`: Applies EXIF transpose and angle deskewing only — ideal for already clean digital PNGs or Vision LLMs.

## Confidence Calibration

- TrOCR computes length-normalized geometric-mean sequence probability (`exp(mean_log_prob)`) from `compute_transition_scores` (when supported by `transformers`), combined with `ConfidenceScorer` lexical heuristics.
- Repetitive hallucination patterns (e.g. `o o o o` or 6+ repeated characters) automatically incur a `-0.40` confidence penalty so low-quality regions are flagged for review.
