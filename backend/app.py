"""FastAPI backend entrypoint for the Handwritten Digital Recognition System."""
import logging
import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

project_root = Path(__file__).resolve().parents[1]
if str(project_root) not in sys.path:
    sys.path.insert(0, str(project_root))

from backend.api.export import router as export_router
from backend.api.health import router as health_router
from backend.api.history import router as history_router
from backend.api.recognize import router as recognize_router
from backend.api.upload import router as upload_router
from backend.database.database import init_db
from backend.utils.constants import (
    API_DESCRIPTION,
    API_TITLE,
    API_VERSION,
    DIRECTORIES,
    LOG_LEVEL,
)

logging.basicConfig(
    level=getattr(logging, LOG_LEVEL.upper(), logging.INFO),
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ensure required storage directories and database tables exist on startup."""
    for directory in DIRECTORIES:
        os.makedirs(directory, exist_ok=True)
    init_db()
    yield


app = FastAPI(
    title=API_TITLE,
    version=API_VERSION,
    description=API_DESCRIPTION,
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

cors_origins_env = os.getenv("CORS_ORIGINS", "*").strip()
allow_origins = (
    ["*"]
    if cors_origins_env == "*"
    else [o.strip() for o in cors_origins_env.split(",") if o.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=(allow_origins != ["*"]),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["Root"])
async def root():
    """Return basic service status and API version."""
    return {
        "success": True,
        "message": "Handwritten Digital Recognition API is running.",
        "version": API_VERSION,
        "docs": "/docs",
    }


app.include_router(health_router)
app.include_router(upload_router, prefix="/api/v1")
app.include_router(recognize_router, prefix="/api/v1")
app.include_router(export_router, prefix="/api/v1")
app.include_router(history_router, prefix="/api/v1")
