"""PaddleOCR engine adapter compatible with PaddleOCR v2 and v3+."""
import logging
from typing import Any, Dict, List
import numpy as np

from backend.ocr.base import group_rects_into_lines, load_bgr_from_path, polygon_to_rect
from backend.ocr.postprocessing import enhance_text_quality
from backend.ocr.preprocessing import preprocess_image

logger = logging.getLogger(__name__)


class PaddleOCREngine:
    """PaddleOCR recognition wrapper with safe v2/v3 initialization and line grouping."""

    def __init__(self, language: str = "en", use_gpu: bool = False) -> None:
        from paddleocr import PaddleOCR

        self.language = language
        try:
            # PaddleOCR >= 3.0 constructor
            device = "gpu" if use_gpu else "cpu"
            self.ocr = PaddleOCR(
                use_textline_orientation=True,
                lang=language,
                device=device,
            )
            self._is_v3 = True
        except (TypeError, ValueError):
            # PaddleOCR 2.x constructor
            self.ocr = PaddleOCR(
                use_angle_cls=True,
                lang=language,
                use_gpu=use_gpu,
            )
            self._is_v3 = False

    def recognize_image(
        self,
        image_path: str,
        spell_check: bool = True,
        preprocess_mode: str = "handwriting",
    ) -> Dict[str, Any]:
        """Run PaddleOCR on an image path."""
        image = load_bgr_from_path(image_path)
        return self.recognize_array(
            image, spell_check=spell_check, preprocess_mode=preprocess_mode
        )

    def recognize_array(
        self,
        image: np.ndarray,
        spell_check: bool = True,
        preprocess_mode: str = "handwriting",
    ) -> Dict[str, Any]:
        """Run PaddleOCR on a 3-channel preprocessed numpy image."""
        processed = preprocess_image(image, mode=preprocess_mode, deskew=True)
        if self._is_v3 and hasattr(self.ocr, "predict"):
            results = self.ocr.predict(processed)
        else:
            results = self.ocr.ocr(processed, cls=True)
        return self.parse_results(results, spell_check=spell_check)

    def parse_results(self, results: Any, spell_check: bool = True) -> Dict[str, Any]:
        """Normalize PaddleOCR v2 or v3 predictions into standard OCR output."""
        boxes: List[Dict[str, Any]] = []
        confidences: List[float] = []

        if results:
            first = results[0] if isinstance(results, list) else results
            # Handle PaddleOCR v3 dict-style result objects
            if isinstance(first, dict) and "rec_texts" in first:
                polys = first.get("dt_polys") or []
                texts = first.get("rec_texts") or []
                scores = first.get("rec_scores") or []
                for poly, txt, conf in zip(polys, texts, scores):
                    if not str(txt).strip():
                        continue
                    rect = polygon_to_rect(poly)
                    conf_pct = round(max(0.0, min(100.0, float(conf) * 100.0)), 2)
                    boxes.append({**rect, "text": str(txt).strip(), "confidence": conf_pct})
                    confidences.append(conf_pct)
            elif isinstance(first, list):
                for line in first:
                    bbox, (detected_text, conf) = line[0], line[1]
                    if not str(detected_text).strip():
                        continue
                    rect = polygon_to_rect(bbox)
                    conf_pct = round(max(0.0, min(100.0, float(conf) * 100.0)), 2)
                    boxes.append({**rect, "text": str(detected_text).strip(), "confidence": conf_pct})
                    confidences.append(conf_pct)

        raw_text, line_entries = group_rects_into_lines(boxes)
        enhanced_text = enhance_text_quality(raw_text, enable_spellcheck=spell_check)
        avg_conf = round(sum(confidences) / len(confidences), 2) if confidences else 0.0

        return {
            "engine": "PaddleOCR",
            "text": enhanced_text or raw_text,
            "raw_text": raw_text,
            "confidence": avg_conf,
            "boxes": line_entries,
            "lines": line_entries,
            "detections": len(line_entries),
        }
