"""Markdown (.md) export functionality."""
import logging
from datetime import datetime

from backend.exports.base import normalize_confidence_ratio, safe_output_path

logger = logging.getLogger(__name__)


class MarkdownExporter:
    """Export OCR results to clean, readable Markdown."""

    def __init__(self, output_dir: str = "outputs/md") -> None:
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
        """Write OCR metadata table and recognized text block into a Markdown file."""
        output_path = safe_output_path(self.output_dir, filename, ".md")
        conf_ratio = normalize_confidence_ratio(confidence)
        processed_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        lines = [
            f"# OCR Result — {filename}",
            "",
            "| Field | Value |",
            "|---|---|",
            f"| **Original File** | `{filename}` |",
            f"| **OCR Engine** | {engine} |",
            f"| **Language** | {language} |",
            f"| **Confidence** | {conf_ratio:.2%} |",
            f"| **Processed** | {processed_at} |",
        ]
        if metadata:
            for k, v in metadata.items():
                lines.append(f"| **{k}** | {v} |")

        lines.extend(
            [
                "",
                "## Recognized Text",
                "",
                extracted_text or "_No text detected._",
                "",
            ]
        )

        with open(output_path, "w", encoding="utf-8") as file:
            file.write("\n".join(lines))

        logger.info("Markdown exported to %s", output_path)
        return output_path
