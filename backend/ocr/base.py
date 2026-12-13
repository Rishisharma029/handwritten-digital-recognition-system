"""Shared helpers for OCR engine adapters."""
from typing import Any, Dict, Iterable, List, Tuple
import numpy as np

from backend.utils.image_loader import load_image_from_path


def load_bgr_from_path(image_path: str) -> np.ndarray:
    """Load an image or PDF first page with EXIF orientation correction."""
    return load_image_from_path(image_path)


def polygon_to_rect(bbox: Iterable[Iterable[float]]) -> Dict[str, int]:
    """Convert a 4-point polygon `[[x, y], ...]` into `{x, y, width, height}`."""
    pts = list(bbox)
    xs = [int(round(p[0])) for p in pts]
    ys = [int(round(p[1])) for p in pts]
    x_min, x_max = min(xs), max(xs)
    y_min, y_max = min(ys), max(ys)
    return {
        "x": max(0, x_min),
        "y": max(0, y_min),
        "width": max(1, x_max - x_min),
        "height": max(1, y_max - y_min),
    }


def group_rects_into_lines(items: List[Dict[str, Any]]) -> Tuple[str, List[Dict[str, Any]]]:
    """
    Sort detection dicts `{x, y, width, height, text, confidence}` into natural
    top-to-bottom, left-to-right lines and return `(joined_text, line_entries)`.
    """
    if not items:
        return "", []

    sorted_items = sorted(items, key=lambda b: (b["y"] + b["height"] * 0.5, b["x"]))
    heights = sorted(b["height"] for b in sorted_items)
    median_h = heights[len(heights) // 2] if heights else 24
    y_tol = max(8.0, median_h * 0.55)

    lines: List[List[Dict[str, Any]]] = []
    for item in sorted_items:
        cy = item["y"] + item["height"] * 0.5
        if not lines:
            lines.append([item])
            continue
        prev_line = lines[-1]
        prev_cy = sum(w["y"] + w["height"] * 0.5 for w in prev_line) / len(prev_line)
        if abs(cy - prev_cy) <= y_tol:
            prev_line.append(item)
        else:
            lines.append([item])

    line_texts: List[str] = []
    line_entries: List[Dict[str, Any]] = []
    for idx, line in enumerate(lines, start=1):
        line.sort(key=lambda w: w["x"])
        x_min = min(w["x"] for w in line)
        y_min = min(w["y"] for w in line)
        x_max = max(w["x"] + w["width"] for w in line)
        y_max = max(w["y"] + w["height"] for w in line)
        text = " ".join(w["text"] for w in line if w.get("text"))
        avg_conf = sum(w["confidence"] for w in line) / len(line)
        line_texts.append(text)
        line_entries.append(
            {
                "line_number": idx,
                "x": x_min,
                "y": y_min,
                "width": max(1, x_max - x_min),
                "height": max(1, y_max - y_min),
                "text": text,
                "raw_text": text,
                "confidence": round(avg_conf, 2),
            }
        )

    return "\n".join(line_texts), line_entries
