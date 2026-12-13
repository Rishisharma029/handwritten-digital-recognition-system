"""Recognition API supporting multi-engine OCR, multi-page PDFs, and history persistence."""
import logging
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.database.crud import OCRHistoryCRUD
from backend.database.database import get_db
from backend.ocr.engine_manager import engine_manager
from backend.utils.constants import MAX_PDF_PAGES, UPLOAD_DIR
from backend.utils.helpers import generate_filename
from backend.utils.image_loader import get_file_type, load_pages_from_path
from backend.utils.validators import Validator

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/recognize", tags=["Recognition"])

UPLOAD_FOLDER = Path(UPLOAD_DIR)
UPLOAD_FOLDER.mkdir(parents=True, exist_ok=True)


class OCRResponse(BaseModel):
    id: Optional[int] = None
    filename: str
    extracted_text: str
    raw_text: str = ""
    confidence: float
    engine: str = "TrOCR"
    model_variant: str = ""
    processing_time: float = 0.0
    language: str = "English"
    page_count: int = 1
    detections: int = 0
    boxes: List[Dict[str, Any]] = []
    lines: List[Dict[str, Any]] = []


@router.post("", response_model=OCRResponse)
@router.post("/", response_model=OCRResponse, include_in_schema=False)
async def recognize(
    file: UploadFile = File(...),
    engine: str = Form("TrOCR"),
    language: str = Form("English"),
    gpu: bool = Form(False),
    auto_save: bool = Form(True),
    beam_size: int = Form(4),
    spell_check: bool = Form(True),
    preprocess_mode: str = Form("handwriting"),
    model_variant: Optional[str] = Form(None),
    api_key: Optional[str] = Form(None),
    vision_provider: Optional[str] = Form(None),
    max_pages: int = Form(MAX_PDF_PAGES),
    db: Session = Depends(get_db),
):
    """Run OCR recognition across an image or multi-page PDF and optionally save to history."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file selected")

    start_time = time.time()
    safe_name = Validator.sanitize_filename(file.filename)

    try:
        Validator.validate_filename(safe_name)
        Validator.validate_extension(safe_name)
        Validator.validate_engine(engine)
        Validator.validate_language(language)

        content = await file.read()
        Validator.validate_size(len(content))

        UPLOAD_FOLDER.mkdir(parents=True, exist_ok=True)
        stored_name = generate_filename(safe_name)
        destination = UPLOAD_FOLDER / stored_name
        destination.write_bytes(content)

        pages = load_pages_from_path(
            str(destination),
            max_pages=max(1, min(int(max_pages), MAX_PDF_PAGES)),
        )
        for page in pages:
            Validator.validate_dimensions(page)

        logger.info(
            "Running OCR engine=%s pages=%d file=%s beam=%d",
            engine,
            len(pages),
            safe_name,
            beam_size,
        )
        ocr_result = engine_manager.recognize_pages(
            pages,
            engine=engine,
            language=language,
            gpu=gpu,
            spell_check=spell_check,
            preprocess_mode=preprocess_mode,
            beam_size=beam_size,
            model_variant=model_variant,
            api_key=api_key,
            vision_provider=vision_provider,
        )

        extracted_text = ocr_result.get("text") or "No text detected in the uploaded image."
        raw_text = ocr_result.get("raw_text") or extracted_text
        confidence = float(ocr_result.get("confidence") or 0.0)
        engine_name = ocr_result.get("engine", engine)
        language_name = ocr_result.get("language", language)
        page_count = int(ocr_result.get("page_count") or len(pages))
        detections = int(ocr_result.get("detections") or 0)
        processing_time = round(time.time() - start_time, 3)

        history_id: Optional[int] = None
        if auto_save:
            saved = OCRHistoryCRUD.create_with_document(
                db=db,
                stored_filename=stored_name,
                original_filename=safe_name,
                file_path=destination,
                file_type=get_file_type(safe_name),
                file_size=len(content),
                extracted_text=extracted_text,
                raw_text=raw_text,
                confidence=confidence,
                processing_time=processing_time,
                engine=engine_name,
                language=language_name,
                page_count=page_count,
                detections=detections,
            )
            history_id = saved.id

        return OCRResponse(
            id=history_id,
            filename=safe_name,
            extracted_text=extracted_text,
            raw_text=raw_text,
            confidence=confidence,
            engine=engine_name,
            model_variant=ocr_result.get("model_variant", ""),
            processing_time=processing_time,
            language=language_name,
            page_count=page_count,
            detections=detections,
            boxes=ocr_result.get("boxes") or [],
            lines=ocr_result.get("lines") or [],
        )
    except HTTPException:
        raise
    except ValueError as exc:
        logger.warning("Validation error during recognition: %s", exc)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Recognition error: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc)) from exc
