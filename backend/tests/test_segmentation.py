"""Unit tests for TrOCR line segmentation algorithms (density valleys + projection fallback)."""
import cv2
import numpy as np

from backend.ocr.trocr import TrOCREngine


def _bare_trocr_instance() -> TrOCREngine:
    """Instantiate TrOCREngine without downloading Hugging Face weights for geometry tests."""
    return TrOCREngine.__new__(TrOCREngine)


def test_group_boxes_density_separates_multiline_words():
    engine = _bare_trocr_instance()
    # Two horizontal lines at y~100 and y~300, unordered detections
    detections = [
        ([[200, 290], [320, 290], [320, 330], [200, 330]], "world", 0.9),
        ([[40, 80], [160, 80], [160, 125], [40, 125]], "First", 0.95),
        ([[180, 85], [290, 85], [290, 125], [180, 125]], "line", 0.92),
        ([[40, 285], [160, 285], [160, 330], [40, 330]], "Hello", 0.94),
    ]
    lines = engine._group_boxes_density(detections, height_target=1000)
    assert len(lines) == 2
    assert lines[0]["easyocr_text"] == "First line"
    assert lines[1]["easyocr_text"] == "Hello world"


def test_projection_segmentation_fallback():
    engine = _bare_trocr_instance()
    canvas = np.full((300, 600, 3), 255, dtype=np.uint8)
    cv2.putText(canvas, "Top handwritten row", (30, 75), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 0, 0), 3)
    cv2.putText(canvas, "Bottom handwritten row", (30, 220), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 0, 0), 3)
    lines = engine._segment_lines_projection(canvas)
    assert len(lines) == 2
    assert lines[0]["bbox"][0][1] < lines[1]["bbox"][0][1]
