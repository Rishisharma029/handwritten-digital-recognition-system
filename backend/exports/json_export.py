"""JSON export functionality."""
import json
import logging
from datetime import datetime

from backend.exports.base import normalize_confidence_ratio, safe_output_path

logger = logging.getLogger(__name__)


class JSONExporter:
    """Export OCR results to structured UTF-8 JSON."""

    def __init__(self, output_dir: str = "outputs/json") -> None:
        self.output_dir = output_dir

    def export(
        self,
        filename: str,
        extracted_text: str,
        confidence: float,
        engine: str = "TrOCR",
        language: str = "English",
        metadata: dict = None,
    ) -> str:
        """Write OCR output and metadata as formatted JSON."""
        output_path = safe_output_path(self.output_dir, filename, ".json")
        conf_ratio = normalize_confidence_ratio(confidence)
        text = extracted_text or ""

        payload = {
            "filename": filename,
            "engine": engine,
            "language": language,
            "confidence": round(conf_ratio * 100.0, 2),
            "timestamp": datetime.now().isoformat(),
            "stats": {
                "characters": len(text),
                "words": len(text.split()),
                "lines": len([ln for ln in text.splitlines() if ln.strip()]),
            },
            "text": text,
            "metadata": metadata or {},
        }

        with open(output_path, "w", encoding="utf-8") as file:
            json.dump(payload, file, indent=2, ensure_ascii=False)

        logger.info("JSON exported to %s", output_path)
        return output_path
