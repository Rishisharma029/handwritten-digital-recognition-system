"""EasyOCR engine adapter with reading-order line reconstruction and standardized output."""
from typing import Any, Dict, List, Optional
import numpy as np

try:
    import easyocr
except ImportError:  # pragma: no cover
    easyocr = None

from backend.ocr.base import group_rects_into_lines, load_bgr_from_path, polygon_to_rect
from backend.ocr.postprocessing import enhance_text_quality
from backend.ocr.preprocessing import preprocess_image


class EasyOCREngine:
    """EasyOCR text detection and recognition engine."""

    def __init__(self, languages: Optional[List[str]] = None, gpu: bool = False) -> None:
        if easyocr is None:
            raise ImportError("EasyOCR requires the 'easyocr' package. Install with: pip install easyocr")
        self.languages = languages or ["en"]
        self.reader = easyocr.Reader(self.languages, gpu=gpu)

    def recognize_image(
        self,
        image_path: str,
        spell_check: bool = True,
        preprocess_mode: str = "handwriting",
    ) -> Dict[str, Any]:
        """Run EasyOCR on an image path."""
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
        """Run EasyOCR on a BGR or grayscale numpy image array."""
        processed = preprocess_image(image, mode=preprocess_mode, deskew=True)
        # EasyOCR benefits from RGB input; preprocess_image returns RGB when handwriting/printed
        results = self.reader.readtext(processed)
        return self.parse_results(results, spell_check=spell_check)

    def parse_results(self, results: list, spell_check: bool = True) -> Dict[str, Any]:
        """Convert raw EasyOCR detections into standardized line-ordered output."""
        boxes: List[Dict[str, Any]] = []
        confidences: List[float] = []

        for detection in results:
            bbox, detected_text, conf = detection[0], detection[1], float(detection[2])
            if not detected_text or not str(detected_text).strip():
                continue
            rect = polygon_to_rect(bbox)
            conf_pct = round(max(0.0, min(100.0, conf * 100.0)), 2)
            boxes.append({**rect, "text": detected_text.strip(), "confidence": conf_pct})
            confidences.append(conf_pct)

        raw_text, line_entries = group_rects_into_lines(boxes)
        enhanced_text = enhance_text_quality(raw_text, enable_spellcheck=spell_check)
        avg_conf = round(sum(confidences) / len(confidences), 2) if confidences else 0.0

        return {
            "engine": "EasyOCR",
            "text": enhanced_text or raw_text,
            "raw_text": raw_text,
            "confidence": avg_conf,
            "boxes": line_entries,
            "lines": line_entries,
            "detections": len(line_entries),
        }
