"""Adaptive computer-vision preprocessing utilities for handwritten and printed OCR."""
import logging
import cv2
import numpy as np

from backend.utils.constants import CLAHE_CLIP_LIMIT, CLAHE_GRID_SIZE

logger = logging.getLogger(__name__)


def ensure_grayscale(image: np.ndarray) -> np.ndarray:
    """Safely convert BGR, BGRA, or grayscale arrays to 2D uint8 grayscale."""
    if image is None or image.size == 0:
        raise ValueError("Empty image passed to preprocessing.")
    if image.ndim == 2:
        return image
    if image.shape[2] == 4:
        return cv2.cvtColor(image, cv2.COLOR_BGRA2GRAY)
    if image.shape[2] == 3:
        return cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    return image[:, :, 0]


def ensure_bgr(image: np.ndarray) -> np.ndarray:
    """Safely convert grayscale or BGRA arrays to 3-channel BGR."""
    if image is None or image.size == 0:
        raise ValueError("Empty image passed to preprocessing.")
    if image.ndim == 2:
        return cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
    if image.shape[2] == 4:
        return cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)
    return image


def resize_image(image: np.ndarray, width: int = 1280, height: int = 720) -> np.ndarray:
    """Resize image within (width, height) while maintaining aspect ratio."""
    h, w = image.shape[:2]
    if h == 0 or w == 0:
        raise ValueError("Invalid image dimensions.")
    aspect_ratio = w / h
    if aspect_ratio > width / height:
        new_width = width
        new_height = max(1, int(width / aspect_ratio))
    else:
        new_height = height
        new_width = max(1, int(height * aspect_ratio))
    return cv2.resize(image, (new_width, new_height), interpolation=cv2.INTER_AREA)


def remove_shadows(image: np.ndarray) -> np.ndarray:
    """Normalize uneven paper illumination and shadows using morphological background division."""
    gray = ensure_grayscale(image)
    # Estimate smooth paper background via large median/dilate kernel
    kernel_size = max(15, (min(gray.shape[:2]) // 20) | 1)
    dilated = cv2.dilate(gray, np.ones((7, 7), np.uint8))
    background = cv2.medianBlur(dilated, min(kernel_size, 51))
    # Divide foreground by estimated paper background to whiten shadows cleanly
    normalized = cv2.divide(gray, background, scale=255)
    return normalized


def denoise_image(image: np.ndarray) -> np.ndarray:
    """Remove sensor/paper grain while preserving thin handwriting strokes."""
    return cv2.bilateralFilter(image, 7, 50, 50)


def enhance_contrast(image: np.ndarray) -> np.ndarray:
    """Apply CLAHE local contrast enhancement on grayscale image."""
    gray = ensure_grayscale(image)
    clahe = cv2.createCLAHE(clipLimit=CLAHE_CLIP_LIMIT, tileGridSize=CLAHE_GRID_SIZE)
    return clahe.apply(gray)


def deskew_image(image: np.ndarray, max_angle: float = 15.0) -> np.ndarray:
    """Deskew tilted pages safely using dark-ink moments and white padding."""
    gray = ensure_grayscale(image)
    # Invert so ink strokes have positive mass instead of bright paper dominating moments
    inverted = 255 - gray
    _, ink_mask = cv2.threshold(inverted, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    coords = np.column_stack(np.where(ink_mask > 0))
    if len(coords) < 20:
        return image

    rect = cv2.minAreaRect(coords)
    angle = rect[-1]
    if angle < -45:
        angle = -(90 + angle)
    elif angle > 45:
        angle = 90 - angle
    else:
        angle = -angle

    # Guard against wild 90-degree flips on square/sparse inputs
    if abs(angle) < 0.4 or abs(angle) > max_angle:
        return image

    h, w = image.shape[:2]
    center = (w / 2.0, h / 2.0)
    rotation_matrix = cv2.getRotationMatrix2D(center, angle, 1.0)
    border_val = (255, 255, 255) if image.ndim == 3 else 255
    return cv2.warpAffine(
        image,
        rotation_matrix,
        (w, h),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=border_val,
    )


def sharpen_image(image: np.ndarray) -> np.ndarray:
    """Mildly sharpen strokes using unsharp masking."""
    blurred = cv2.GaussianBlur(image, (0, 0), sigmaX=1.2)
    return cv2.addWeighted(image, 1.35, blurred, -0.35, 0)


def preprocess_for_trocr_line(line_image: np.ndarray, remove_shadow: bool = True) -> np.ndarray:
    """Prepare a single text-line crop for TrOCR (soft tone, high contrast, RGB)."""
    gray = remove_shadows(line_image) if remove_shadow else ensure_grayscale(line_image)
    denoised = cv2.fastNlMeansDenoising(gray, None, h=3, templateWindowSize=7, searchWindowSize=21)
    enhanced = enhance_contrast(denoised)
    return cv2.cvtColor(enhanced, cv2.COLOR_GRAY2RGB)


def preprocess_image(
    image: np.ndarray,
    mode: str = "handwriting",
    deskew: bool = True,
) -> np.ndarray:
    """
    Adaptive full-page preprocessing pipeline.

    Modes:
      - 'handwriting': shadow removal + gentle denoise + CLAHE (preserves cursive grayscale detail)
      - 'printed' / 'threshold': shadow removal + adaptive binary threshold + sharpen (for Tesseract/clean scans)
      - 'light': light resize + deskew only
    """
    try:
        target = ensure_bgr(image)
        if max(target.shape[:2]) > 2200:
            target = resize_image(target, width=1800, height=1800)

        if deskew:
            target = deskew_image(target)

        normalized_mode = (mode or "handwriting").strip().lower()
        if normalized_mode == "light":
            return target

        shadow_free = remove_shadows(target)
        denoised = denoise_image(shadow_free)
        enhanced = enhance_contrast(denoised)

        if normalized_mode in {"printed", "threshold", "binary"}:
            thresholded = cv2.adaptiveThreshold(
                enhanced,
                255,
                cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                cv2.THRESH_BINARY,
                15,
                8,
            )
            sharpened = sharpen_image(thresholded)
            return cv2.cvtColor(sharpened, cv2.COLOR_GRAY2RGB)

        sharpened = sharpen_image(enhanced)
        return cv2.cvtColor(sharpened, cv2.COLOR_GRAY2RGB)
    except Exception as exc:
        logger.error("Error preprocessing image: %s", exc)
        raise
