"""DOCX (Word) export functionality."""
import logging
from datetime import datetime
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH

from backend.exports.base import normalize_confidence_ratio, safe_output_path

logger = logging.getLogger(__name__)


class DocxExporter:
    """Export OCR results to formatted Word (.docx) documents."""

    def __init__(self, output_dir: str = "outputs/docx") -> None:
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
        """Write OCR metadata table and line-preserved text to a DOCX file."""
        output_path = safe_output_path(self.output_dir, filename, ".docx")
        conf_ratio = normalize_confidence_ratio(confidence)

        doc = Document()
        title = doc.add_heading("OCR Result Document", 0)
        title.alignment = WD_ALIGN_PARAGRAPH.CENTER

        doc.add_heading("Document Information", level=2)
        meta_rows = [
            ("Original File", str(filename)),
            ("OCR Engine", str(engine)),
            ("Language", str(language)),
            ("Confidence", f"{conf_ratio:.2%}"),
            ("Processed", datetime.now().strftime("%Y-%m-%d %H:%M:%S")),
        ]
        if metadata:
            meta_rows.extend((str(k), str(v)) for k, v in metadata.items())

        table = doc.add_table(rows=len(meta_rows), cols=2)
        table.style = "Light Grid Accent 1"
        for idx, (label, value) in enumerate(meta_rows):
            table.rows[idx].cells[0].text = label
            table.rows[idx].cells[1].text = value

        doc.add_heading("Recognized Text", level=2)
        for line in (extracted_text or "").splitlines() or [""]:
            doc.add_paragraph(line)

        doc.save(output_path)
        logger.info("DOCX exported to %s", output_path)
        return output_path
