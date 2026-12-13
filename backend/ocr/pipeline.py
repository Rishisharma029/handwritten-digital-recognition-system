"""High-level OCR pipeline wrapper delegating cleanly to EngineManager."""
import logging
from typing import Any, Dict, Optional
import numpy as np

from backend.ocr.confidence import ConfidenceScorer
from backend.ocr.engine_manager import EngineManager, engine_manager
from backend.ocr.postprocessing import enhance_text_quality
from backend.utils.constants import DEFAULT_ENGINE
from backend.utils.image_loader import load_pages_from_path

logger = logging.getLogger(__name__)


class OCRPipeline:
    """Complete OCR pipeline for single images, multi-page PDFs, and numpy arrays."""

    def __init__(
        self,
        engine: str = DEFAULT_ENGINE,
        language: str = "English",
        gpu: bool = False,
        manager: Optional[EngineManager] = None,
    ) -> None:
        self.engine = engine
        self.language = language
        self.gpu = gpu
        self.manager = manager or engine_manager
        self.confidence_scorer = ConfidenceScorer(threshold=0.5)

    def process_image(self, image_path: str, **kwargs) -> Dict[str, Any]:
        """Process an image or PDF path through the OCR pipeline."""
        pages = load_pages_from_path(image_path)
        result = self.manager.recognize_pages(
            pages,
            engine=kwargs.pop("engine", self.engine),
            language=kwargs.pop("language", self.language),
            gpu=kwargs.pop("gpu", self.gpu),
            **kwargs,
        )
        return self._enrich_result(result)

    def process_array(self, image_array: np.ndarray, **kwargs) -> Dict[str, Any]:
        """Process an in-memory numpy array through the OCR pipeline."""
        result = self.manager.recognize(
            image_array,
            engine=kwargs.pop("engine", self.engine),
            language=kwargs.pop("language", self.language),
            gpu=kwargs.pop("gpu", self.gpu),
            **kwargs,
        )
        return self._enrich_result(result)

    def _enrich_result(self, result: Dict[str, Any]) -> Dict[str, Any]:
        conf_norm = (result.get("confidence") or 0.0) / 100.0
        result["confidence_label"] = self.confidence_scorer.get_confidence_label(conf_norm)
        result["is_confident"] = self.confidence_scorer.is_confident(conf_norm)
        result["success"] = True
        return result

    @staticmethod
    def _postprocess_text(text: str, enable_spellcheck: bool = True) -> str:
        return enhance_text_quality(text, enable_spellcheck=enable_spellcheck)
