"""CRUD operations for Document and OCRHistory database models."""
from pathlib import Path
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from backend.database.models import Document, OCRHistory


def serialize_history(record: OCRHistory) -> Dict[str, Any]:
    """Convert an OCRHistory ORM object to an API-ready dictionary."""
    filename = record.document.original_filename if record.document else "manual-save"
    return {
        "id": record.id,
        "filename": filename,
        "text": record.extracted_text,
        "extracted_text": record.extracted_text,
        "raw_text": record.raw_text or record.extracted_text,
        "confidence": float(record.confidence or 0.0),
        "processing_time": float(record.processing_time or 0.0),
        "engine": record.engine,
        "language": record.language,
        "page_count": int(record.page_count or 1),
        "detections": int(record.detections or 0),
        "created_at": record.created_at.isoformat() if record.created_at else None,
    }


class OCRHistoryCRUD:
    """Unified CRUD helpers for OCR recognition records."""

    @staticmethod
    def create_with_document(
        db: Session,
        stored_filename: str,
        original_filename: str,
        file_path: Path,
        file_type: str,
        file_size: int,
        extracted_text: str,
        raw_text: str,
        confidence: float,
        processing_time: float,
        engine: str,
        language: str,
        page_count: int = 1,
        detections: int = 0,
    ) -> OCRHistory:
        """Create a Document and linked OCRHistory record atomically."""
        document = Document(
            filename=stored_filename,
            original_filename=original_filename,
            file_path=str(file_path),
            file_type=file_type,
            file_size=file_size,
        )
        db.add(document)
        db.flush()

        history_entry = OCRHistory(
            document_id=document.id,
            extracted_text=extracted_text,
            raw_text=raw_text,
            confidence=confidence,
            processing_time=processing_time,
            engine=engine,
            language=language,
            page_count=page_count,
            detections=detections,
        )
        db.add(history_entry)
        db.commit()
        db.refresh(history_entry)
        return history_entry

    @staticmethod
    def create_standalone(
        db: Session,
        filename: str,
        extracted_text: str,
        confidence: float,
        engine: str = "TrOCR",
        language: str = "English",
        raw_text: Optional[str] = None,
    ) -> OCRHistory:
        """Create a standalone OCRHistory record (with optional synthetic Document name)."""
        document = Document(
            filename=filename,
            original_filename=filename,
            file_path="",
            file_type="manual",
            file_size=len(extracted_text.encode("utf-8")),
        )
        db.add(document)
        db.flush()

        history_entry = OCRHistory(
            document_id=document.id,
            extracted_text=extracted_text,
            raw_text=raw_text or extracted_text,
            confidence=confidence,
            engine=engine,
            language=language,
        )
        db.add(history_entry)
        db.commit()
        db.refresh(history_entry)
        return history_entry

    @staticmethod
    def get_by_id(db: Session, record_id: int) -> Optional[OCRHistory]:
        """Return a single OCRHistory record by primary key."""
        return db.query(OCRHistory).filter(OCRHistory.id == record_id).first()

    @staticmethod
    def get_all(
        db: Session,
        skip: int = 0,
        limit: int = 100,
        query: Optional[str] = None,
    ) -> List[OCRHistory]:
        """Return paginated OCRHistory rows sorted newest-first."""
        q = db.query(OCRHistory).outerjoin(Document).order_by(OCRHistory.created_at.desc())
        if query:
            like = f"%{query.strip()}%"
            q = q.filter(
                (OCRHistory.extracted_text.ilike(like))
                | (OCRHistory.engine.ilike(like))
                | (Document.original_filename.ilike(like))
            )
        return q.offset(skip).limit(limit).all()

    @staticmethod
    def update_text(
        db: Session,
        record_id: int,
        extracted_text: str,
    ) -> Optional[OCRHistory]:
        """Update the user-edited text of an existing OCRHistory record."""
        record = OCRHistoryCRUD.get_by_id(db, record_id)
        if record is None:
            return None
        record.extracted_text = extracted_text
        db.commit()
        db.refresh(record)
        return record

    @staticmethod
    def delete(db: Session, record_id: int) -> bool:
        """Delete a single OCRHistory record by ID."""
        record = OCRHistoryCRUD.get_by_id(db, record_id)
        if record is None:
            return False
        db.delete(record)
        db.commit()
        return True

    @staticmethod
    def clear(db: Session) -> int:
        """Delete all history and document records and return count deleted."""
        count = db.query(OCRHistory).delete()
        db.query(Document).delete()
        db.commit()
        return count
