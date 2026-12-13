"""Input validation and filename sanitization helpers."""
import os
import re
from pathlib import Path

from backend.utils.constants import (
    EASYOCR,
    EXPORT_FORMATS,
    LANGUAGE_ALIASES,
    MAX_IMAGE_SIZE,
    PADDLEOCR,
    SUPPORTED_EXTENSIONS,
    SUPPORTED_LANGUAGES,
    TESSERACT,
    TROCR,
    TROCR_LARGE,
    TROCR_PRINTED,
    VISION_LLM,
)

SUPPORTED_ENGINES = {
    EASYOCR,
    TROCR,
    TROCR_LARGE,
    TROCR_PRINTED,
    PADDLEOCR,
    TESSERACT,
    VISION_LLM,
    "easyocr",
    "trocr",
    "trocr-base",
    "trocr-large",
    "trocr-printed",
    "paddleocr",
    "paddle",
    "tesseract",
    "vision_llm",
    "vision-llm",
    "gemini",
    "openai",
    "auto",
}


class Validator:
    """Validation helpers for uploads, OCR parameters, and exports."""

    @staticmethod
    def sanitize_filename(filename: str) -> str:
        """Return a safe single-segment filename free of traversal characters."""
        base = Path(filename or "document").name
        cleaned = re.sub(r"[^a-zA-Z0-9_.\- ()]", "_", base).strip(" .")
        return cleaned or "document"

    @staticmethod
    def validate_extension(filename: str) -> bool:
        """Ensure the file extension is a supported image or PDF format."""
        extension = os.path.splitext(filename)[1].lower()
        if extension not in SUPPORTED_EXTENSIONS:
            raise ValueError(f"Unsupported file type: {extension}")
        return True

    @staticmethod
    def validate_size(size: int) -> bool:
        """Ensure uploaded byte size does not exceed MAX_IMAGE_SIZE."""
        if size <= 0:
            raise ValueError("Uploaded file is empty.")
        if size > MAX_IMAGE_SIZE:
            raise ValueError(
                f"Maximum allowed size is {MAX_IMAGE_SIZE // (1024 * 1024)} MB"
            )
        return True

    @staticmethod
    def validate_file(path: str) -> bool:
        """Ensure target file exists on disk."""
        if not os.path.exists(path):
            raise FileNotFoundError(path)
        return True

    @staticmethod
    def validate_engine(engine: str) -> bool:
        """Validate OCR engine identifier."""
        if not engine or engine.strip().lower() not in SUPPORTED_ENGINES:
            raise ValueError(f"Unsupported OCR Engine: {engine}")
        return True

    @staticmethod
    def validate_language(language: str) -> bool:
        """Validate display language name or ISO language code."""
        normalized = (language or "").strip().lower()
        code = LANGUAGE_ALIASES.get(normalized, normalized)
        if code not in SUPPORTED_LANGUAGES:
            raise ValueError(f"Unsupported language: {language}")
        return True

    @staticmethod
    def validate_filename(filename: str) -> bool:
        """Reject path traversal or illegal filename characters."""
        if not filename or ".." in filename or "/" in filename or "\\" in filename:
            raise ValueError("Invalid filename.")
        pattern = r"^[a-zA-Z0-9_. ()\-]+$"
        if not re.match(pattern, filename):
            raise ValueError("Invalid filename.")
        return True

    @staticmethod
    def validate_dimensions(image) -> bool:
        """Ensure loaded image array has positive height and width."""
        if image is None or len(image.shape) < 2:
            raise ValueError("Invalid image dimensions.")
        h, w = image.shape[:2]
        if h <= 0 or w <= 0:
            raise ValueError("Invalid image dimensions.")
        return True

    @staticmethod
    def validate_text(text: str) -> bool:
        """Ensure OCR text is a non-None string."""
        if text is None:
            raise ValueError("OCR text cannot be None.")
        if not isinstance(text, str):
            raise TypeError("OCR text must be a string.")
        return True

    @staticmethod
    def validate_confidence(score: float) -> bool:
        """Ensure confidence lies within [0, 100]."""
        if not isinstance(score, (int, float)):
            raise TypeError("Confidence must be numeric.")
        if score < 0 or score > 100:
            raise ValueError("Confidence must be between 0 and 100.")
        return True

    @staticmethod
    def validate_export(fmt: str) -> bool:
        """Ensure requested export format is supported."""
        fmt_lower = (fmt or "").strip().lower()
        if fmt_lower not in EXPORT_FORMATS:
            raise ValueError(f"Unsupported export format: {fmt}")
        return True
