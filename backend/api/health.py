"""Health check and engine capability endpoints."""
import logging
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.database.database import get_db
from backend.ocr.engine_manager import get_engine_catalog
from backend.utils.constants import (
    API_VERSION,
    DISPLAY_LANGUAGE_MAP,
    MAX_IMAGE_SIZE,
    MAX_PDF_PAGES,
)

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Health"])


def _check_database(db: Session) -> str:
    try:
        db.execute(text("SELECT 1"))
        return "connected"
    except Exception as exc:
        logger.warning("Database health check failed: %s", exc)
        return "error"


def _gpu_available() -> bool:
    try:
        import torch

        return bool(torch.cuda.is_available())
    except Exception:
        return False


@router.get("/health")
@router.get("/api/v1/health")
async def health_check(db: Session = Depends(get_db)):
    """Verify API availability and live database connectivity."""
    db_status = _check_database(db)
    return {
        "status": "healthy" if db_status == "connected" else "degraded",
        "service": "handwritten-text-recognition-api",
        "version": API_VERSION,
        "database": db_status,
        "api": "online",
        "gpu_available": _gpu_available(),
    }


@router.get("/api/v1/health/ready")
async def readiness_check(db: Session = Depends(get_db)):
    """Detailed readiness check reporting available OCR engines and runtime config."""
    db_status = _check_database(db)
    engines = get_engine_catalog()
    return {
        "ready": db_status == "connected",
        "services": {
            "api": "ready",
            "database": "ready" if db_status == "connected" else "error",
            "ocr_engine": "ready" if any(e["available"] for e in engines) else "limited",
        },
        "gpu_available": _gpu_available(),
        "engines": engines,
    }


@router.get("/api/v1/engines")
async def list_capabilities():
    """Return supported OCR engines, languages, and upload limits."""
    return {
        "engines": get_engine_catalog(),
        "languages": list(DISPLAY_LANGUAGE_MAP.values()),
        "gpu_available": _gpu_available(),
        "max_upload_mb": MAX_IMAGE_SIZE // (1024 * 1024),
        "max_pdf_pages": MAX_PDF_PAGES,
    }
