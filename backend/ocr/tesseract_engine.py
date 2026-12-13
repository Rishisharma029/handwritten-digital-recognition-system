"""Tesseract OCR engine adapter with Windows path auto-detection and line reconstruction."""
import os
import shutil
from typing import Any, Dict, List
import numpy as np

try:
    import pytesseract
except ImportError:  # pragma: no cover
    pytesseract = None

from backend.ocr.base import load_bgr_from_path
from backend.ocr.postprocessing import enhance_text_quality
from backend.ocr.preprocessing import ensure_grayscale, preprocess_image

_WINDOWS_TESSERACT_CANDIDATES = (
    r"C:\Program Files\Tesseract-OCR\tesseract.exe",
    r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
)


def _configure_tesseract_cmd() -> None:
    """Resolve Tesseract executable path across Linux, macOS, and Windows."""
    env_cmd = os.getenv("TESSERACT_CMD")
    if env_cmd and os.path.exists(env_cmd):
        pytesseract.pytesseract.tesseract_cmd = env_cmd
        return
    if shutil.which("tesseract"):
        return
    for candidate in _WINDOWS_TESSERACT_CANDIDATES:
        if os.path.exists(candidate):
            pytesseract.pytesseract.tesseract_cmd = candidate
            return


class TesseractEngine:
    """Tesseract OCR wrapper with line grouping and confidence scoring."""

    def __init__(self, language: str = "eng") -> None:
        if pytesseract is None:
            raise ImportError(
                "Tesseract requires the 'pytesseract' package. Install with: pip install pytesseract"
            )
        _configure_tesseract_cmd()
        self.language = language

    def recognize_image(
        self,
        image_path: str,
        spell_check: bool = True,
        preprocess_mode: str = "printed",
    ) -> Dict[str, Any]:
        """Run Tesseract on an image path."""
        image = load_bgr_from_path(image_path)
        return self.recognize_array(
            image, spell_check=spell_check, preprocess_mode=preprocess_mode
        )

    def recognize_array(
        self,
        image: np.ndarray,
        spell_check: bool = True,
        preprocess_mode: str = "printed",
    ) -> Dict[str, Any]:
        """Run Tesseract on a numpy image array."""
        mode = preprocess_mode if preprocess_mode in {"light", "printed", "threshold"} else "printed"
        processed = preprocess_image(image, mode=mode, deskew=True)
        gray = ensure_grayscale(processed)
        return self.extract_text(gray, spell_check=spell_check)

    def extract_text(self, image: np.ndarray, spell_check: bool = True) -> Dict[str, Any]:
        """Run `image_to_data` and reconstruct ordered lines with bounding boxes."""
        data = pytesseract.image_to_data(
            image,
            lang=self.language,
            config="--oem 3 --psm 6",
            output_type=pytesseract.Output.DICT,
        )

        lines_map: Dict[tuple, List[Dict[str, Any]]] = {}
        confidence_scores: List[float] = []
        n = len(data["text"])

        for i in range(n):
            word = (data["text"][i] or "").strip()
            if not word:
                continue
            try:
                conf = float(data["conf"][i])
            except (ValueError, TypeError):
                continue
            if conf < 0:
                continue

            key = (data["block_num"][i], data["par_num"][i], data["line_num"][i])
            lines_map.setdefault(key, []).append(
                {
                    "word": word,
                    "x": int(data["left"][i]),
                    "y": int(data["top"][i]),
                    "width": max(1, int(data["width"][i])),
                    "height": max(1, int(data["height"][i])),
                    "confidence": conf,
                }
            )
            confidence_scores.append(conf)

        raw_lines: List[str] = []
        line_entries: List[Dict[str, Any]] = []
        for idx, (_key, words) in enumerate(lines_map.items(), start=1):
            x_min = min(w["x"] for w in words)
            y_min = min(w["y"] for w in words)
            x_max = max(w["x"] + w["width"] for w in words)
            y_max = max(w["y"] + w["height"] for w in words)
            line_text = " ".join(w["word"] for w in words)
            line_conf = round(sum(w["confidence"] for w in words) / len(words), 2)
            raw_lines.append(line_text)
            line_entries.append(
                {
                    "line_number": idx,
                    "x": x_min,
                    "y": y_min,
                    "width": max(1, x_max - x_min),
                    "height": max(1, y_max - y_min),
                    "text": line_text,
                    "raw_text": line_text,
                    "confidence": line_conf,
                }
            )

        raw_text = "\n".join(raw_lines)
        enhanced_text = enhance_text_quality(raw_text, enable_spellcheck=spell_check)
        avg_conf = round(sum(confidence_scores) / len(confidence_scores), 2) if confidence_scores else 0.0

        return {
            "engine": "Tesseract",
            "text": enhanced_text or raw_text,
            "raw_text": raw_text,
            "confidence": avg_conf,
            "boxes": line_entries,
            "lines": line_entries,
            "detections": len(line_entries),
        }
