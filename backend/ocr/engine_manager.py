"""Lazy-loading OCR engine manager supporting local DL models, classic OCR, and Vision LLMs."""
import importlib.util
import logging
import os
import shutil
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

from backend.utils.constants import (
    DEFAULT_ENGINE,
    DISPLAY_LANGUAGE_MAP,
    EASYOCR,
    EASYOCR_LANG_MAP,
    LANGUAGE_ALIASES,
    PADDLEOCR,
    PADDLE_LANG_MAP,
    TESSERACT,
    TESSERACT_LANG_MAP,
    TROCR,
    TROCR_LARGE,
    TROCR_MODELS,
    TROCR_PRINTED,
    VISION_LLM,
)

logger = logging.getLogger(__name__)

ENGINE_DISPLAY_NAMES = {
    EASYOCR: "EasyOCR",
    TROCR: "TrOCR",
    TROCR_LARGE: "TrOCR Large",
    TROCR_PRINTED: "TrOCR Printed",
    PADDLEOCR: "PaddleOCR",
    TESSERACT: "Tesseract",
    VISION_LLM: "Vision LLM",
}


def normalize_engine(engine: str) -> str:
    """Normalize client-supplied engine string to canonical identifier."""
    mapping = {
        "easyocr": EASYOCR,
        "trocr": TROCR,
        "trocr-base": TROCR,
        "trocr-large": TROCR_LARGE,
        "trocr-printed": TROCR_PRINTED,
        "paddleocr": PADDLEOCR,
        "paddle": PADDLEOCR,
        "tesseract": TESSERACT,
        "vision_llm": VISION_LLM,
        "vision-llm": VISION_LLM,
        "gemini": VISION_LLM,
        "openai": VISION_LLM,
    }
    key = (engine or "").strip().lower()
    if key == "auto":
        return pick_best_available_engine()
    return mapping.get(key, DEFAULT_ENGINE)


def normalize_language(language: str) -> str:
    """Normalize language display name or ISO code to 2-letter code."""
    return LANGUAGE_ALIASES.get((language or "").strip().lower(), "en")


def display_language(code: str) -> str:
    """Convert 2-letter ISO code to human-readable display name."""
    return DISPLAY_LANGUAGE_MAP.get(code, "English")


def _module_available(name: str) -> bool:
    return importlib.util.find_spec(name) is not None


def _tesseract_binary_available() -> bool:
    if os.getenv("TESSERACT_CMD") and os.path.exists(os.environ["TESSERACT_CMD"]):
        return True
    if shutil.which("tesseract"):
        return True
    return any(
        os.path.exists(p)
        for p in (
            r"C:\Program Files\Tesseract-OCR\tesseract.exe",
            r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
        )
    )


def pick_best_available_engine() -> str:
    """Select the strongest locally installed OCR engine in priority order."""
    if _module_available("transformers") and _module_available("torch"):
        return TROCR
    if _module_available("easyocr"):
        return EASYOCR
    if _module_available("paddleocr"):
        return PADDLEOCR
    if _module_available("pytesseract") and _tesseract_binary_available():
        return TESSERACT
    return TROCR


def get_engine_catalog() -> List[Dict[str, Any]]:
    """Return engine metadata and availability flags for API clients."""
    has_torch = _module_available("torch") and _module_available("transformers")
    has_easyocr = _module_available("easyocr")
    has_paddle = _module_available("paddleocr")
    has_tess = _module_available("pytesseract") and _tesseract_binary_available()
    has_vision_env = bool(
        os.getenv("GEMINI_API_KEY") or os.getenv("OPENAI_API_KEY") or os.getenv("VISION_API_KEY")
    )

    return [
        {
            "id": "TrOCR",
            "name": "TrOCR Base",
            "tag": "Best for Handwriting",
            "available": has_torch,
            "supports_handwriting": True,
            "supports_beam_search": True,
        },
        {
            "id": "trocr-large",
            "name": "TrOCR Large",
            "tag": "Highest Local Accuracy",
            "available": has_torch,
            "supports_handwriting": True,
            "supports_beam_search": True,
        },
        {
            "id": "EasyOCR",
            "name": "EasyOCR",
            "tag": "Multilingual & Scene Text",
            "available": has_easyocr,
            "supports_handwriting": True,
            "supports_beam_search": False,
        },
        {
            "id": "PaddleOCR",
            "name": "PaddleOCR",
            "tag": "Structured Documents",
            "available": has_paddle,
            "supports_handwriting": True,
            "supports_beam_search": False,
        },
        {
            "id": "Tesseract",
            "name": "Tesseract OCR",
            "tag": "Fast Printed Scans",
            "available": has_tess,
            "supports_handwriting": False,
            "supports_beam_search": False,
        },
        {
            "id": "vision_llm",
            "name": "Vision LLM (Gemini / OpenAI)",
            "tag": "Complex Cursive & Tables (API Key)",
            "available": True,
            "configured_on_server": has_vision_env,
            "supports_handwriting": True,
            "supports_beam_search": False,
        },
    ]


class EngineManager:
    """Load OCR engines on demand, cache local weights, and run single/multi-page inference."""

    def __init__(self) -> None:
        self._engines: Dict[Tuple[Any, ...], Any] = {}

    def _create_engine(
        self,
        engine: str,
        language: str,
        gpu: bool,
        model_variant: Optional[str] = None,
        beam_size: int = 4,
    ):
        if engine == EASYOCR:
            from backend.ocr.easyocr_engine import EasyOCREngine

            langs = EASYOCR_LANG_MAP.get(language, ["en"])
            return EasyOCREngine(languages=langs, gpu=gpu)

        if engine in {TROCR, TROCR_LARGE, TROCR_PRINTED}:
            from backend.ocr.trocr import TrOCREngine

            target_model = model_variant or TROCR_MODELS.get(engine, TROCR_MODELS[TROCR])
            return TrOCREngine(model_name=target_model, gpu=gpu, beam_size=beam_size)

        if engine == PADDLEOCR:
            from backend.ocr.paddle_engine import PaddleOCREngine

            paddle_lang = PADDLE_LANG_MAP.get(language, "en")
            return PaddleOCREngine(language=paddle_lang, use_gpu=gpu)

        if engine == TESSERACT:
            from backend.ocr.tesseract_engine import TesseractEngine

            tess_lang = TESSERACT_LANG_MAP.get(language, "eng")
            return TesseractEngine(language=tess_lang)

        raise ValueError(f"Unsupported OCR engine: {engine}")

    def get_engine(
        self,
        engine: str,
        language: str = "en",
        gpu: bool = False,
        model_variant: Optional[str] = None,
        beam_size: int = 4,
    ):
        """Return `(engine_instance, normalized_engine, normalized_language)` from cache or disk."""
        normalized_engine = normalize_engine(engine)
        normalized_language = normalize_language(language)
        cache_key = (
            normalized_engine,
            normalized_language,
            bool(gpu),
            model_variant or "",
            int(beam_size),
        )

        if cache_key not in self._engines:
            logger.info(
                "Loading OCR engine=%s language=%s gpu=%s model=%s beam=%s",
                normalized_engine,
                normalized_language,
                gpu,
                model_variant or "default",
                beam_size,
            )
            self._engines[cache_key] = self._create_engine(
                normalized_engine,
                normalized_language,
                gpu,
                model_variant=model_variant,
                beam_size=beam_size,
            )

        return self._engines[cache_key], normalized_engine, normalized_language

    def recognize(
        self,
        image: np.ndarray,
        engine: str = DEFAULT_ENGINE,
        language: str = "en",
        gpu: bool = False,
        spell_check: bool = True,
        preprocess_mode: str = "handwriting",
        beam_size: int = 4,
        model_variant: Optional[str] = None,
        api_key: Optional[str] = None,
        vision_provider: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Run single-page OCR and return standardized metadata."""
        normalized_engine = normalize_engine(engine)
        normalized_language = normalize_language(language)

        if normalized_engine == VISION_LLM:
            from backend.ocr.vision_llm_engine import VisionLLMEngine

            raw_eng = (engine or "").strip().lower()
            provider = vision_provider or (raw_eng if raw_eng in {"gemini", "openai"} else None)
            # Never cache VisionLLMEngine instances holding per-request API keys
            ocr_engine = VisionLLMEngine(
                provider=provider,
                model=model_variant,
                api_key=api_key,
            )
        else:
            ocr_engine, normalized_engine, normalized_language = self.get_engine(
                normalized_engine,
                normalized_language,
                gpu,
                model_variant=model_variant,
                beam_size=beam_size,
            )

        # Call recognize_array cleanly while staying compatible with minimal mock engines in tests
        try:
            result = ocr_engine.recognize_array(
                image,
                spell_check=spell_check,
                preprocess_mode=preprocess_mode,
            )
        except TypeError:
            result = ocr_engine.recognize_array(image)

        text_out = (result.get("text") or "").strip()
        raw_out = (result.get("raw_text") or text_out).strip()

        return {
            "engine": ENGINE_DISPLAY_NAMES.get(
                normalized_engine, result.get("engine", normalized_engine)
            ),
            "model_variant": result.get("model_variant") or model_variant or "",
            "text": text_out,
            "raw_text": raw_out,
            "confidence": round(float(result.get("confidence") or 0.0), 2),
            "language": display_language(normalized_language),
            "boxes": result.get("boxes") or [],
            "lines": result.get("lines") or result.get("boxes") or [],
            "detections": int(result.get("detections") or 0),
        }

    def recognize_pages(
        self,
        pages: List[np.ndarray],
        **kwargs,
    ) -> Dict[str, Any]:
        """Run OCR across multiple pages (e.g. multi-page PDF) and merge results cleanly."""
        if not pages:
            raise ValueError("No pages provided for OCR.")

        if len(pages) == 1:
            single = self.recognize(pages[0], **kwargs)
            single["page_count"] = 1
            return single

        page_texts: List[str] = []
        page_raws: List[str] = []
        all_lines: List[Dict[str, Any]] = []
        all_boxes: List[Dict[str, Any]] = []
        confs: List[float] = []
        last_meta: Dict[str, Any] = {}

        for page_idx, page_img in enumerate(pages, start=1):
            res = self.recognize(page_img, **kwargs)
            last_meta = res
            if res["text"]:
                page_texts.append(f"--- Page {page_idx} ---\n{res['text']}")
                page_raws.append(f"--- Page {page_idx} ---\n{res['raw_text']}")
                confs.append(res["confidence"])

            for item in res.get("lines") or []:
                all_lines.append({**item, "page": page_idx})
            for box in res.get("boxes") or []:
                all_boxes.append({**box, "page": page_idx})

        avg_conf = round(sum(confs) / len(confs), 2) if confs else 0.0
        return {
            "engine": last_meta.get("engine", DEFAULT_ENGINE),
            "model_variant": last_meta.get("model_variant", ""),
            "text": "\n\n".join(page_texts),
            "raw_text": "\n\n".join(page_raws),
            "confidence": avg_conf,
            "language": last_meta.get("language", "English"),
            "boxes": all_boxes,
            "lines": all_lines,
            "detections": len(all_lines),
            "page_count": len(pages),
        }


engine_manager = EngineManager()
