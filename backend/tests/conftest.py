"""Shared pytest fixtures with isolated SQLite test database and upload/output directories."""
import os
import sys
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app import app
from backend.database.database import Base, get_db


@pytest.fixture()
def test_db_session(tmp_path):
    """Provide an isolated file-backed SQLite database session per test."""
    db_file = tmp_path / "test_ocr.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        engine.dispose()


@pytest.fixture()
def client(tmp_path, monkeypatch):
    """FastAPI TestClient backed by an isolated SQLite DB and temp folders."""
    db_file = tmp_path / "api_test.db"
    test_engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    def _override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    import backend.api.upload as upload_mod
    import backend.api.recognize as recognize_mod
    import backend.api.export as export_mod
    import backend.api.health as health_mod

    tmp_uploads = tmp_path / "uploads"
    tmp_uploads.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(upload_mod, "UPLOAD_FOLDER", tmp_uploads)
    monkeypatch.setattr(recognize_mod, "UPLOAD_FOLDER", tmp_uploads)

    monkeypatch.setattr(export_mod, "PDF_OUTPUT", str(tmp_path / "pdf"))
    monkeypatch.setattr(export_mod, "DOCX_OUTPUT", str(tmp_path / "docx"))
    monkeypatch.setattr(export_mod, "TXT_OUTPUT", str(tmp_path / "txt"))
    monkeypatch.setattr(export_mod, "JSON_OUTPUT", str(tmp_path / "json"))
    monkeypatch.setattr(export_mod, "MD_OUTPUT", str(tmp_path / "md"))
    monkeypatch.setitem(export_mod._EXPORTERS, "pdf", (export_mod.PDFExporter, str(tmp_path / "pdf"), "application/pdf"))
    monkeypatch.setitem(export_mod._EXPORTERS, "docx", (export_mod.DocxExporter, str(tmp_path / "docx"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document"))
    monkeypatch.setitem(export_mod._EXPORTERS, "txt", (export_mod.TxtExporter, str(tmp_path / "txt"), "text/plain"))
    monkeypatch.setitem(export_mod._EXPORTERS, "json", (export_mod.JSONExporter, str(tmp_path / "json"), "application/json"))
    monkeypatch.setitem(export_mod._EXPORTERS, "md", (export_mod.MarkdownExporter, str(tmp_path / "md"), "text/markdown"))

    app.dependency_overrides[get_db] = _override_get_db
    # Ensure health check DB ping uses the test DB too
    assert health_mod is not None
    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()
    test_engine.dispose()
