"""SQLAlchemy ORM models for uploaded documents and OCR history records."""
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from .database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Document(Base):
    """Metadata record for an uploaded image or PDF document."""

    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    original_filename = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_type = Column(String(50), nullable=False)
    file_size = Column(Integer)
    uploaded_at = Column(DateTime, default=_utc_now)

    history = relationship(
        "OCRHistory",
        back_populates="document",
        cascade="all, delete-orphan",
    )


class OCRHistory(Base):
    """Persisted OCR recognition job output and quality metadata."""

    __tablename__ = "ocr_history"

    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=True)
    extracted_text = Column(Text, nullable=False)
    raw_text = Column(Text, nullable=True)
    confidence = Column(Float, default=0.0)
    processing_time = Column(Float, default=0.0)
    engine = Column(String(50), default="TrOCR")
    language = Column(String(50), default="English")
    page_count = Column(Integer, default=1)
    detections = Column(Integer, default=0)
    created_at = Column(DateTime, default=_utc_now)

    document = relationship("Document", back_populates="history")
