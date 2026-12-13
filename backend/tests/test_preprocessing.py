"""Unit tests for computer-vision preprocessing and EXIF-aware image loading."""
import cv2
import numpy as np
from PIL import Image

from backend.ocr.preprocessing import (
    deskew_image,
    ensure_bgr,
    ensure_grayscale,
    preprocess_for_trocr_line,
    preprocess_image,
    remove_shadows,
)
from backend.utils.image_loader import load_image_from_path


def _synthetic_note_image(angle_deg: float = 0.0) -> np.ndarray:
    canvas = np.full((240, 480, 3), 245, dtype=np.uint8)
    cv2.putText(canvas, "Handwritten Sample Line 1", (30, 90), cv2.FONT_HERSHEY_SCRIPT_SIMPLEX, 0.9, (25, 25, 25), 2)
    cv2.putText(canvas, "Neural OCR Pipeline Test", (30, 165), cv2.FONT_HERSHEY_SCRIPT_SIMPLEX, 0.9, (25, 25, 25), 2)
    if angle_deg:
        mat = cv2.getRotationMatrix2D((240, 120), angle_deg, 1.0)
        canvas = cv2.warpAffine(canvas, mat, (480, 240), borderValue=(245, 245, 245))
    return canvas


def test_channel_helpers():
    gray = np.zeros((50, 50), dtype=np.uint8)
    bgr = ensure_bgr(gray)
    assert bgr.shape == (50, 50, 3)
    back = ensure_grayscale(bgr)
    assert back.shape == (50, 50)


def test_remove_shadows_preserves_shape():
    img = _synthetic_note_image()
    cleaned = remove_shadows(img)
    assert cleaned.shape == img.shape[:2]
    assert cleaned.dtype == np.uint8


def test_deskew_keeps_white_corners():
    tilted = _synthetic_note_image(angle_deg=6.0)
    fixed = deskew_image(tilted)
    assert fixed.shape == tilted.shape
    # Corner pixel should remain light paper, never black fill
    assert int(fixed[0, 0].mean()) > 180


def test_preprocess_modes():
    img = _synthetic_note_image()
    for mode in ("handwriting", "printed", "light"):
        out = preprocess_image(img, mode=mode)
        assert out.ndim == 3 and out.shape[2] == 3
    line = preprocess_for_trocr_line(img[50:120, 10:460])
    assert line.ndim == 3 and line.shape[2] == 3


def test_exif_transpose_on_load(tmp_path):
    # Save a wide 120x60 image tagged with EXIF Orientation=6 (rotate 270 CW / 90 CCW -> 60x120)
    img_path = tmp_path / "rotated.jpg"
    pil_img = Image.new("RGB", (120, 60), color=(255, 255, 255))
    exif = pil_img.getexif()
    exif[274] = 6  # Orientation: Rotate 90 CW when displayed
    pil_img.save(img_path, exif=exif)

    loaded = load_image_from_path(str(img_path))
    assert loaded.shape[0] == 120 and loaded.shape[1] == 60
