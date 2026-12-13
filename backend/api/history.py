"""History API backed by SQLAlchemy CRUD helpers."""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.database.crud import OCRHistoryCRUD, serialize_history
from backend.database.database import get_db

router = APIRouter(prefix="/history", tags=["History"])


class HistoryItem(BaseModel):
    filename: str
    extracted_text: str
    confidence: float
    engine: str = "TrOCR"
    language: str = "English"
    raw_text: Optional[str] = None


class HistoryPatch(BaseModel):
    extracted_text: str


@router.post("/save")
async def save_history(item: HistoryItem, db: Session = Depends(get_db)):
    """Manually save an OCR result (for instance, from In-Browser OCR mode)."""
    record = OCRHistoryCRUD.create_standalone(
        db=db,
        filename=item.filename,
        extracted_text=item.extracted_text,
        confidence=item.confidence,
        engine=item.engine,
        language=item.language,
        raw_text=item.raw_text,
    )
    return {"message": "History saved successfully", "item": serialize_history(record)}


@router.get("")
@router.get("/", include_in_schema=False)
async def get_history(
    q: Optional[str] = Query(None, description="Filter by filename, engine, or text"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """Return saved OCR history items newest-first with optional search filtering."""
    records = OCRHistoryCRUD.get_all(db, skip=skip, limit=limit, query=q)
    return [serialize_history(r) for r in records]


@router.get("/{history_id}")
async def get_history_item(history_id: int, db: Session = Depends(get_db)):
    """Fetch a single OCR history record by ID."""
    record = OCRHistoryCRUD.get_by_id(db, history_id)
    if record is None:
        raise HTTPException(status_code=404, detail="History not found")
    return serialize_history(record)


@router.patch("/{history_id}")
async def update_history_item(
    history_id: int,
    patch: HistoryPatch,
    db: Session = Depends(get_db),
):
    """Update the recognized text for an existing history entry after inline user edits."""
    record = OCRHistoryCRUD.update_text(db, history_id, patch.extracted_text)
    if record is None:
        raise HTTPException(status_code=404, detail="History not found")
    return {"message": "History updated successfully", "item": serialize_history(record)}


@router.delete("/{history_id}")
async def delete_history(history_id: int, db: Session = Depends(get_db)):
    """Delete a single OCR history entry."""
    if not OCRHistoryCRUD.delete(db, history_id):
        raise HTTPException(status_code=404, detail="History not found")
    return {"message": "History deleted successfully"}


@router.delete("")
@router.delete("/", include_in_schema=False)
async def clear_history(db: Session = Depends(get_db)):
    """Delete all OCR history entries."""
    deleted = OCRHistoryCRUD.clear(db)
    return {"message": "All history cleared", "deleted": deleted}
