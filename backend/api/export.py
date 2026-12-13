"""Document export API supporting PDF, DOCX, TXT, JSON, and Markdown."""
import os
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

from backend.exports import (
    DocxExporter,
    JSONExporter,
    MarkdownExporter,
    PDFExporter,
    TxtExporter,
)
from backend.utils.constants import (
    DOCX_OUTPUT,
    JSON_OUTPUT,
    MD_OUTPUT,
    PDF_OUTPUT,
    TXT_OUTPUT,
)

router = APIRouter(prefix="/export", tags=["Export"])


class ExportRequest(BaseModel):
    filename: str
    text: str
    confidence: float = 0.0
    engine: str = "TrOCR"
    language: str = "English"


_EXPORTERS = {
    "pdf": (PDFExporter, PDF_OUTPUT, "application/pdf"),
    "docx": (
        DocxExporter,
        DOCX_OUTPUT,
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ),
    "txt": (TxtExporter, TXT_OUTPUT, "text/plain"),
    "json": (JSONExporter, JSON_OUTPUT, "application/json"),
    "md": (MarkdownExporter, MD_OUTPUT, "text/markdown"),
}


def _run_export(fmt: str, data: ExportRequest) -> FileResponse:
    exporter_cls, output_dir, media_type = _EXPORTERS[fmt]
    try:
        exporter = exporter_cls(output_dir=output_dir)
        output_path = exporter.export(
            filename=data.filename,
            extracted_text=data.text,
            confidence=data.confidence,
            engine=data.engine,
            language=data.language,
        )
        return FileResponse(
            output_path,
            filename=os.path.basename(output_path),
            media_type=media_type,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/txt")
async def export_txt(data: ExportRequest):
    """Export OCR result as a plain text (.txt) document."""
    return _run_export("txt", data)


@router.post("/json")
async def export_json(data: ExportRequest):
    """Export OCR result as structured JSON (.json)."""
    return _run_export("json", data)


@router.post("/pdf")
async def export_pdf(data: ExportRequest):
    """Export OCR result as a formatted PDF (.pdf) report."""
    return _run_export("pdf", data)


@router.post("/docx")
async def export_docx(data: ExportRequest):
    """Export OCR result as a Word (.docx) document."""
    return _run_export("docx", data)


@router.post("/md")
async def export_markdown(data: ExportRequest):
    """Export OCR result as a Markdown (.md) document."""
    return _run_export("md", data)
