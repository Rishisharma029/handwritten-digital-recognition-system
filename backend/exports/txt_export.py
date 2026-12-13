"""Plain text export functionality."""
import logging
from datetime import datetime

from backend.exports.base import normalize_confidence_ratio, safe_output_path

logger = logging.getLogger(__name__)


class TxtExporter:
    """Export OCR results to UTF-8 plain text files."""

    def __init__(self, output_dir: str = "outputs/txt") -> None:
        self.output_dir = output_dir

    def export(
        self,
        filename: str,
        extracted_text: str,
        confidence: float,
        engine: str = "TrOCR",
        language: str = "English",
        metadata: dict = None,
        include_metadata: bool = True,
    ) -> str:
        """Write recognized text and optional metadata header to a TXT file."""
        output_path = safe_output_path(self.output_dir, filename, ".txt")
        conf_ratio = normalize_confidence_ratio(confidence)

        with open(output_path, "w", encoding="utf-8") as file:
            if include_metadata:
                file.write("=" * 60 + "\n")
                file.write("OCR RESULT DOCUMENT\n")
                file.write("=" * 60 + "\n\n")
                file.write(f"Original File: {filename}\n")
                file.write(f"OCR Engine: {engine}\n")
                file.write(f"Language: {language}\n")
                file.write(f"Confidence: {conf_ratio:.2%}\n")
                file.write(f"Processed: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
                if metadata:
                    for key, value in metadata.items():
                        file.write(f"{key}: {value}\n")
                file.write("\n" + "-" * 60 + "\n\nRECOGNIZED TEXT:\n\n")

            file.write(extracted_text or "")

            if include_metadata:
                file.write("\n\n" + "=" * 60 + "\nEND OF DOCUMENT\n" + "=" * 60 + "\n")

        logger.info("TXT exported to %s", output_path)
        return output_path
