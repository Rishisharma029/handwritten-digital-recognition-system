"""Confidence scoring and hallucination detection for OCR results."""
import logging
import re

logger = logging.getLogger(__name__)

_REPETITION_RE = re.compile(r"\b(\w+)(?:\s+\1){3,}\b", re.IGNORECASE)
_CHAR_RUN_RE = re.compile(r"(.)\1{5,}")


class ConfidenceScorer:
    """Combine model sequence probability with lexical quality heuristics."""

    def __init__(self, threshold: float = 0.5):
        self.threshold = threshold

    def calculate_confidence(self, text: str, model_confidence: float = 0.85) -> float:
        """
        Calculate overall confidence score in `[0.0, 1.0]`.

        Args:
            text: Recognized text string.
            model_confidence: Normalized model probability score in `[0.0, 1.0]` (or `[0, 100]`).
        """
        if not text or not text.strip():
            return 0.0

        norm_model = model_confidence / 100.0 if model_confidence > 1.0 else float(model_confidence)
        norm_model = max(0.0, min(1.0, norm_model))

        text_quality = self._assess_text_quality(text)
        confidence = 0.72 * norm_model + 0.28 * text_quality
        return round(max(0.0, min(confidence, 1.0)), 4)

    def _assess_text_quality(self, text: str) -> float:
        """Score lexical plausibility and penalize repetitive TrOCR hallucination loops."""
        stripped = text.strip()
        if not stripped:
            return 0.0

        score = 0.45
        if len(stripped) >= 4:
            score += 0.15
        if len(stripped) >= 15:
            score += 0.15

        alnum_count = sum(1 for ch in stripped if ch.isalnum())
        alnum_ratio = alnum_count / len(stripped)
        if 0.55 <= alnum_ratio <= 0.98:
            score += 0.2

        punct_count = sum(1 for ch in stripped if ch in ".,!?;:")
        if punct_count / len(stripped) > 0.35:
            score -= 0.2

        # Penalize repetitive decoding loops such as "0 0 0 0 0"
        if _REPETITION_RE.search(stripped) or _CHAR_RUN_RE.search(stripped):
            score -= 0.4

        return max(0.0, min(score, 1.0))

    def is_confident(self, confidence: float) -> bool:
        """Check whether confidence score meets the threshold."""
        val = confidence / 100.0 if confidence > 1.0 else confidence
        return val >= self.threshold

    def get_confidence_label(self, confidence: float) -> str:
        """Return human-readable tier for normalized or percentage confidence."""
        val = confidence / 100.0 if confidence > 1.0 else confidence
        if val >= 0.90:
            return "Very High"
        if val >= 0.75:
            return "High"
        if val >= 0.50:
            return "Medium"
        if val >= 0.25:
            return "Low"
        return "Very Low"
