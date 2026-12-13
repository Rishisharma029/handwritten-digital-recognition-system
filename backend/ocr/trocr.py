"""Enhanced TrOCR engine with dual-stage line segmentation, batched inference, and calibrated confidence."""
import logging
import math
import os
from typing import Any, Dict, List, Optional

import cv2
import numpy as np
from PIL import Image

try:
    import torch
    from transformers import TrOCRProcessor, VisionEncoderDecoderModel
    _TORCH_AVAILABLE = True
except ImportError:  # pragma: no cover
    torch = None
    TrOCRProcessor = None
    VisionEncoderDecoderModel = None
    _TORCH_AVAILABLE = False

from backend.ocr.confidence import ConfidenceScorer
from backend.ocr.postprocessing import clean_text, enhance_text_quality, normalize_whitespace
from backend.ocr.preprocessing import (
    deskew_image,
    ensure_bgr,
    ensure_grayscale,
    preprocess_for_trocr_line,
)
from backend.utils.constants import TROCR, TROCR_MODELS

logger = logging.getLogger(__name__)


def resolve_trocr_model_name(model_name_or_preset: Optional[str]) -> str:
    """Resolve short preset aliases (e.g. 'trocr-large') to Hugging Face repo IDs."""
    if not model_name_or_preset:
        return TROCR_MODELS[TROCR]
    key = model_name_or_preset.strip().lower()
    return TROCR_MODELS.get(key, model_name_or_preset)


class TrOCREngine:
    """TrOCR handwriting recognition engine with center-density + projection line segmentation and batching."""

    def __init__(
        self,
        model_name: str = TROCR_MODELS[TROCR],
        gpu: bool = False,
        beam_size: int = 4,
        batch_size: int = 8,
    ) -> None:
        if not _TORCH_AVAILABLE:
            raise ImportError(
                "TrOCR requires 'torch' and 'transformers'. Install them with: pip install torch transformers"
            )
        self.model_name = resolve_trocr_model_name(model_name)
        use_cuda = gpu and torch.cuda.is_available()
        use_mps = (
            gpu
            and not use_cuda
            and hasattr(torch.backends, "mps")
            and torch.backends.mps.is_available()
        )
        self.device = "cuda" if use_cuda else ("mps" if use_mps else "cpu")
        self.beam_size = max(1, int(beam_size))
        self.batch_size = max(1, int(batch_size))
        self.confidence_scorer = ConfidenceScorer(threshold=0.5)
        self.detector = None

        logger.info("Loading TrOCR model=%s on device=%s", self.model_name, self.device)
        self.processor = TrOCRProcessor.from_pretrained(self.model_name)
        self.model = VisionEncoderDecoderModel.from_pretrained(self.model_name)
        self.model.to(self.device)
        self.model.eval()

        try:
            import easyocr

            self.detector = easyocr.Reader(["en"], gpu=use_cuda)
            logger.info("EasyOCR word detector loaded for line segmentation")
        except Exception as exc:
            logger.warning(
                "EasyOCR detector unavailable (%s); falling back to projection-profile segmentation",
                exc,
            )

    def recognize_image(
        self,
        image_path: str,
        spell_check: bool = True,
        preprocess_mode: str = "handwriting",
    ) -> Dict[str, Any]:
        """Load image from path and run multi-line TrOCR recognition."""
        if not os.path.exists(image_path):
            raise FileNotFoundError(f"Image file not found: {image_path}")
        data = np.fromfile(image_path, dtype=np.uint8)
        image = cv2.imdecode(data, cv2.IMREAD_COLOR)
        if image is None:
            raise ValueError(f"Unable to load image: {image_path}")
        return self.recognize_array(
            image,
            spell_check=spell_check,
            preprocess_mode=preprocess_mode,
        )

    def recognize_array(
        self,
        image: np.ndarray,
        spell_check: bool = True,
        preprocess_mode: str = "handwriting",
    ) -> Dict[str, Any]:
        """Run line segmentation, preprocessing, batched TrOCR decoding, and confidence scoring."""
        bgr = ensure_bgr(image)
        if preprocess_mode != "light":
            bgr = deskew_image(bgr)

        h, w = bgr.shape[:2]
        height_target = 1000
        scale = height_target / max(1, h)
        resized = cv2.resize(
            bgr,
            (max(1, int(w * scale)), height_target),
            interpolation=cv2.INTER_AREA,
        )

        lines: List[Dict[str, Any]] = []
        if self.detector is not None:
            raw_detections = self.detector.readtext(resized)
            detections = [d for d in raw_detections if d[2] >= 0.11]
            if detections:
                lines = self._group_boxes_density(detections, height_target=height_target)

        if not lines:
            lines = self._segment_lines_projection(resized)

        if not lines:
            return {
                "engine": "TrOCR",
                "model_variant": self.model_name,
                "text": "",
                "raw_text": "",
                "confidence": 0.0,
                "boxes": [],
                "lines": [],
                "detections": 0,
            }

        line_crops: List[np.ndarray] = []
        line_meta: List[Dict[str, Any]] = []

        for item in lines:
            orig_bbox = [[int(p[0] / scale), int(p[1] / scale)] for p in item["bbox"]]
            crop = self._crop_box(bgr, orig_bbox)
            if crop.size == 0:
                continue

            xs = [p[0] for p in orig_bbox]
            ys = [p[1] for p in orig_bbox]
            x_min = max(0, min(xs))
            y_min = max(0, min(ys))
            x_max = min(w, max(xs))
            y_max = min(h, max(ys))

            preprocessed = preprocess_for_trocr_line(
                crop,
                remove_shadow=(preprocess_mode != "light"),
            )
            line_crops.append(preprocessed)
            line_meta.append(
                {
                    "x": x_min,
                    "y": y_min,
                    "width": max(1, x_max - x_min),
                    "height": max(1, y_max - y_min),
                }
            )

        if not line_crops:
            return {
                "engine": "TrOCR",
                "model_variant": self.model_name,
                "text": "",
                "raw_text": "",
                "confidence": 0.0,
                "boxes": [],
                "lines": [],
                "detections": 0,
            }

        decoded_batch = self._extract_batch(line_crops)

        raw_lines: List[str] = []
        enhanced_lines: List[str] = []
        confidence_scores: List[float] = []
        boxes_out: List[Dict[str, Any]] = []
        lines_out: List[Dict[str, Any]] = []

        for idx, (meta, decoded) in enumerate(zip(line_meta, decoded_batch)):
            raw_text = clean_text(normalize_whitespace(decoded["text"]), preserve_lines=False)
            enhanced_text = enhance_text_quality(
                decoded["text"], enable_spellcheck=spell_check
            )
            line_conf = self.confidence_scorer.calculate_confidence(
                enhanced_text or raw_text,
                model_confidence=decoded["confidence"],
            )
            conf_pct = round(line_conf * 100.0, 2)

            if enhanced_text or raw_text:
                raw_lines.append(raw_text)
                enhanced_lines.append(enhanced_text or raw_text)
                confidence_scores.append(line_conf)
                entry = {
                    **meta,
                    "line_number": idx + 1,
                    "text": enhanced_text or raw_text,
                    "raw_text": raw_text,
                    "confidence": conf_pct,
                }
                boxes_out.append(entry)
                lines_out.append(entry)

        avg_conf = (
            sum(confidence_scores) / len(confidence_scores) if confidence_scores else 0.0
        )

        return {
            "engine": "TrOCR",
            "model_variant": self.model_name,
            "text": "\n".join(enhanced_lines),
            "raw_text": "\n".join(raw_lines),
            "confidence": round(avg_conf * 100.0, 2),
            "boxes": boxes_out,
            "lines": lines_out,
            "detections": len(enhanced_lines),
        }

    def _group_boxes_density(self, detections, height_target: int = 1000) -> List[Dict[str, Any]]:
        """Group word bounding boxes into lines using adaptive vertical center-density valleys."""
        word_boxes = []
        for bbox, text, _conf in detections:
            xs = [p[0] for p in bbox]
            ys = [p[1] for p in bbox]
            x_min, x_max = min(xs), max(xs)
            y_min, y_max = min(ys), max(ys)
            word_boxes.append(
                {
                    "x_min": x_min,
                    "x_max": x_max,
                    "y_min": y_min,
                    "y_max": y_max,
                    "cy": int((y_min + y_max) / 2.0),
                    "h": max(1, y_max - y_min),
                    "text": text,
                }
            )

        heights = sorted(b["h"] for b in word_boxes)
        median_h = heights[len(heights) // 2] if heights else 30
        sigma = max(6.0, min(18.0, median_h * 0.35))

        density = np.zeros(height_target, dtype=np.float64)
        for box in word_boxes:
            cy = min(max(0, box["cy"]), height_target - 1)
            density[cy] += 1.0

        kernel_size = int(sigma * 4) + 1
        if kernel_size % 2 == 0:
            kernel_size += 1
        kernel = cv2.getGaussianKernel(kernel_size, sigma)
        smoothed = np.convolve(density, kernel.ravel(), mode="same")

        valleys = [0]
        for y in range(1, height_target - 1):
            if smoothed[y] < smoothed[y - 1] and smoothed[y] <= smoothed[y + 1]:
                valleys.append(y)
        valleys.append(height_target)

        merged_lines: List[Dict[str, Any]] = []
        for idx in range(len(valleys) - 1):
            y_start, y_end = valleys[idx], valleys[idx + 1]
            line_boxes = [b for b in word_boxes if y_start <= b["cy"] < y_end]
            if not line_boxes:
                continue
            line_boxes.sort(key=lambda b: (b["x_min"] + b["x_max"]) / 2.0)
            x_min = min(b["x_min"] for b in line_boxes)
            x_max = max(b["x_max"] for b in line_boxes)
            y_min = min(b["y_min"] for b in line_boxes)
            y_max = max(b["y_max"] for b in line_boxes)
            merged_lines.append(
                {
                    "bbox": [
                        [x_min, y_min],
                        [x_max, y_min],
                        [x_max, y_max],
                        [x_min, y_max],
                    ],
                    "easyocr_text": " ".join(b["text"] for b in line_boxes),
                }
            )

        merged_lines.sort(key=lambda x: x["bbox"][0][1])
        return merged_lines

    def _segment_lines_projection(self, image: np.ndarray) -> List[Dict[str, Any]]:
        """Fallback horizontal ink-projection segmenter when word detector finds no boxes."""
        gray = ensure_grayscale(image)
        h, w = gray.shape
        inverted = cv2.adaptiveThreshold(
            gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 25, 12
        )
        # Clean isolated speckle noise
        inverted = cv2.morphologyEx(inverted, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
        row_ink = inverted.sum(axis=1) / 255.0
        if row_ink.max() <= 3:
            return []

        threshold = max(3.0, float(np.percentile(row_ink[row_ink > 0], 20)) * 0.4)
        in_line = False
        start_y = 0
        lines: List[Dict[str, Any]] = []

        for y in range(h):
            if row_ink[y] > threshold and not in_line:
                in_line = True
                start_y = y
            elif (row_ink[y] <= threshold or y == h - 1) and in_line:
                end_y = y if row_ink[y] <= threshold else h
                if end_y - start_y >= 10:
                    band = inverted[start_y:end_y, :]
                    col_ink = np.where(band.sum(axis=0) > 0)[0]
                    if len(col_ink) > 0:
                        x_min, x_max = int(col_ink[0]), int(col_ink[-1]) + 1
                        lines.append(
                            {
                                "bbox": [
                                    [x_min, start_y],
                                    [x_max, start_y],
                                    [x_max, end_y],
                                    [x_min, end_y],
                                ],
                                "easyocr_text": "",
                            }
                        )
                in_line = False
        return lines

    def _crop_box(self, image: np.ndarray, bbox) -> np.ndarray:
        """Crop bounding box from image with small contextual padding."""
        xs = [int(p[0]) for p in bbox]
        ys = [int(p[1]) for p in bbox]
        pad = 8
        x_min = max(0, min(xs) - pad)
        x_max = min(image.shape[1], max(xs) + pad)
        y_min = max(0, min(ys) - pad)
        y_max = min(image.shape[0], max(ys) + pad)
        return image[y_min:y_max, x_min:x_max]

    def _extract_batch(self, images: List[np.ndarray]) -> List[Dict[str, Any]]:
        """Run batched TrOCR generation and compute calibrated sequence confidence scores."""
        results: List[Dict[str, Any]] = []
        for start in range(0, len(images), self.batch_size):
            batch_np = images[start : start + self.batch_size]
            pil_batch = [Image.fromarray(img) for img in batch_np]
            pixel_values = self.processor(
                images=pil_batch, return_tensors="pt"
            ).pixel_values.to(self.device)

            gen_kwargs: Dict[str, Any] = {
                "max_new_tokens": 128,
                "num_beams": self.beam_size,
                "early_stopping": self.beam_size > 1,
                "no_repeat_ngram_size": 3,
                "output_scores": True,
                "return_dict_in_generate": True,
            }

            with torch.no_grad():
                outputs = self.model.generate(pixel_values, **gen_kwargs)

            sequences = outputs.sequences if hasattr(outputs, "sequences") else outputs
            texts = self.processor.batch_decode(sequences, skip_special_tokens=True)
            seq_confs = self._compute_batch_confidences(outputs, len(texts))

            for text, conf in zip(texts, seq_confs):
                results.append({"text": text, "confidence": conf})
        return results

    def _compute_batch_confidences(self, outputs: Any, batch_len: int) -> List[float]:
        """Compute per-sequence probability `[0.0, 1.0]` from generation transition scores."""
        if not hasattr(outputs, "scores") or not outputs.scores:
            return [0.85] * batch_len

        try:
            beam_indices = getattr(outputs, "beam_indices", None)
            trans_scores = self.model.compute_transition_scores(
                outputs.sequences,
                outputs.scores,
                beam_indices=beam_indices,
                normalize_logits=True,
            )
            confs: List[float] = []
            for row in trans_scores:
                valid = row[torch.isfinite(row)]
                if valid.numel() == 0:
                    confs.append(0.80)
                else:
                    mean_log_prob = float(valid.mean().item())
                    # Length-normalized geometric mean token probability in [0, 1]
                    prob = max(0.05, min(0.99, math.exp(mean_log_prob)))
                    confs.append(prob)
            return confs
        except Exception as exc:
            logger.debug("Falling back from transition score calculation: %s", exc)
            return [0.85] * batch_len
