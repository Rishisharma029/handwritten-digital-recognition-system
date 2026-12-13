"""PDF export functionality with XML escaping and multi-line support."""
import logging
from datetime import datetime
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from backend.exports.base import normalize_confidence_ratio, safe_output_path

logger = logging.getLogger(__name__)


class PDFExporter:
    """Export OCR results to styled PDF documents."""

    def __init__(self, output_dir: str = "outputs/pdf") -> None:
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
        """Render OCR text and metadata into a safe, formatted PDF file."""
        output_path = safe_output_path(self.output_dir, filename, ".pdf")
        conf_ratio = normalize_confidence_ratio(confidence)

        doc = SimpleDocTemplate(output_path, pagesize=letter)
        story = []
        styles = getSampleStyleSheet()

        title_style = ParagraphStyle(
            "OCRTitle",
            parent=styles["Heading1"],
            fontSize=18,
            textColor=colors.HexColor("#1e293b"),
            spaceAfter=14,
        )
        body_style = ParagraphStyle(
            "OCRBody",
            parent=styles["Normal"],
            fontSize=11,
            leading=16,
            textColor=colors.HexColor("#0f172a"),
        )

        story.append(Paragraph("Handwritten Digital Recognition — OCR Report", title_style))
        story.append(Spacer(1, 0.15 * inch))

        rows = [
            ["Original File", escape(str(filename))],
            ["OCR Engine", escape(str(engine))],
            ["Language", escape(str(language))],
            ["Confidence", f"{conf_ratio:.2%}"],
            ["Processed", datetime.now().strftime("%Y-%m-%d %H:%M:%S")],
        ]
        if metadata:
            for k, v in metadata.items():
                rows.append([escape(str(k)), escape(str(v))])

        table = Table(rows, colWidths=[1.8 * inch, 4.7 * inch])
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f1f5f9")),
                    ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#1e293b")),
                    ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                    ("PADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(table)
        story.append(Spacer(1, 0.25 * inch))
        story.append(Paragraph("<b>Recognized Text</b>", styles["Heading2"]))
        story.append(Spacer(1, 0.1 * inch))

        # Escape XML special chars (<, >, &) and preserve explicit line breaks
        for line in (extracted_text or "(No text extracted)").splitlines():
            safe_line = escape(line) if line.strip() else "&nbsp;"
            story.append(Paragraph(safe_line, body_style))

        doc.build(story)
        logger.info("PDF exported to %s", output_path)
        return output_path
