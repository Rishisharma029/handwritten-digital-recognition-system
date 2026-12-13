"""Load images and multi-page PDFs safely with EXIF auto-orientation."""
import os
from pathlib import Path
from typing import List

import cv2
import numpy as np
from PIL import Image, ImageOps

from backend.utils.constants import (
    MAX_PDF_PAGES,
    SUPPORTED_DOCUMENT_FORMATS,
    SUPPORTED_IMAGE_FORMATS,
)


def _pixmap_to_bgr(pix) -> np.ndarray:
    """Convert a PyMuPDF pixmap to an OpenCV BGR array."""
    img = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
    if pix.n == 4:
        return cv2.cvtColor(img, cv2.COLOR_RGBA2BGR)
    if pix.n == 3:
        return cv2.cvtColor(img, cv2.COLOR_RGB2BGR)
    if pix.n == 1:
        return cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
    return img


def load_pdf_pages(
    file_path: str,
    max_pages: int = MAX_PDF_PAGES,
    dpi_scale: float = 2.0,
) -> List[np.ndarray]:
    """Render up to `max_pages` from a PDF file as BGR numpy arrays."""
    try:
        import fitz  # pymupdf
    except ImportError as exc:
        raise ValueError(
            "PDF support requires pymupdf. Install with: pip install pymupdf"
        ) from exc

    doc = fitz.open(file_path)
    try:
        if doc.page_count == 0:
            raise ValueError("PDF has no pages.")

        limit = min(doc.page_count, max_pages) if max_pages > 0 else doc.page_count
        matrix = fitz.Matrix(dpi_scale, dpi_scale)
        pages = []
        for idx in range(limit):
            page = doc.load_page(idx)
            pix = page.get_pixmap(matrix=matrix)
            pages.append(_pixmap_to_bgr(pix))
        return pages
    finally:
        doc.close()


def _load_raster_with_exif(file_path: str) -> np.ndarray:
    """Read an image file while honoring EXIF orientation and Unicode paths."""
    try:
        with Image.open(file_path) as pil_img:
            oriented = ImageOps.exif_transpose(pil_img)
            rgb = oriented.convert("RGB")
            return cv2.cvtColor(np.array(rgb), cv2.COLOR_RGB2BGR)
    except Exception:
        data = np.fromfile(file_path, dtype=np.uint8)
        image = cv2.imdecode(data, cv2.IMREAD_COLOR)
        if image is None:
            raise ValueError(f"Unable to load image: {Path(file_path).name}")
        return image


def load_pages_from_path(
    file_path: str,
    max_pages: int = MAX_PDF_PAGES,
) -> List[np.ndarray]:
    """Load one or more page images (BGR numpy arrays) from an image or PDF path."""
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"File not found: {file_path}")

    extension = path.suffix.lower()
    if extension in SUPPORTED_DOCUMENT_FORMATS:
        return load_pdf_pages(str(path), max_pages=max_pages)

    if extension not in SUPPORTED_IMAGE_FORMATS:
        raise ValueError(f"Unsupported file type: {extension}")

    return [_load_raster_with_exif(str(path))]


def load_image_from_path(file_path: str) -> np.ndarray:
    """Load the first (or only) image array from an image or PDF path."""
    pages = load_pages_from_path(file_path, max_pages=1)
    return pages[0]


def get_file_type(filename: str) -> str:
    """Return 'pdf' for PDFs and 'image' for raster image formats."""
    extension = os.path.splitext(filename)[1].lower()
    return "pdf" if extension in SUPPORTED_DOCUMENT_FORMATS else "image"
