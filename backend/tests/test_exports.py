"""Unit tests for PDF, DOCX, TXT, JSON, and Markdown exporters."""
import json
from pathlib import Path

from backend.exports import (
    DocxExporter,
    JSONExporter,
    MarkdownExporter,
    PDFExporter,
    TxtExporter,
)


def test_all_exporters_handle_special_chars_and_newlines(tmp_path):
    sample_text = "Line 1: x < y & a > b\nLine 2: Handwritten note — 100%"
    filename = "../../my notes.png"

    pdf_path = PDFExporter(output_dir=str(tmp_path / "pdf")).export(filename, sample_text, 92.5)
    assert Path(pdf_path).exists() and Path(pdf_path).stat().st_size > 200

    docx_path = DocxExporter(output_dir=str(tmp_path / "docx")).export(filename, sample_text, 0.925)
    assert Path(docx_path).exists() and Path(docx_path).stat().st_size > 200

    txt_path = TxtExporter(output_dir=str(tmp_path / "txt")).export(filename, sample_text, 92.5)
    txt_body = Path(txt_path).read_text(encoding="utf-8")
    assert "92.50%" in txt_body and "Line 2:" in txt_body

    json_path = JSONExporter(output_dir=str(tmp_path / "json")).export(filename, sample_text, 92.5)
    payload = json.loads(Path(json_path).read_text(encoding="utf-8"))
    assert payload["confidence"] == 92.5
    assert payload["stats"]["lines"] == 2

    md_path = MarkdownExporter(output_dir=str(tmp_path / "md")).export(filename, sample_text, 92.5)
    md_body = Path(md_path).read_text(encoding="utf-8")
    assert "# OCR Result" in md_body and "92.50%" in md_body
