"""Shared base utilities for OCR document exporters."""
import os
import uuid

from backend.utils.validators import Validator


def safe_output_path(output_dir: str, filename: str, extension: str) -> str:
    """Create a collision-safe, traversal-free output file path inside `output_dir`."""
    os.makedirs(output_dir, exist_ok=True)
    safe_name = Validator.sanitize_filename(filename)
    stem = os.path.splitext(safe_name)[0] or "ocr_result"
    ext = extension.lstrip(".")
    unique_suffix = uuid.uuid4().hex[:8]
    return os.path.join(output_dir, f"{stem}_{unique_suffix}.{ext}")


def normalize_confidence_ratio(confidence: float) -> float:
    """Normalize confidence from either `[0, 1]` or `[0, 100]` to a `[0.0, 1.0]` ratio."""
    val = float(confidence or 0.0)
    if val > 1.0:
        val /= 100.0
    return max(0.0, min(1.0, val))
