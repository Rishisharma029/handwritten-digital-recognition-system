"""FastAPI endpoint integration tests using isolated SQLite DB and mocked OCR inference."""
import io
import cv2
import numpy as np


def _png_bytes() -> bytes:
    img = np.full((80, 240, 3), 255, dtype=np.uint8)
    cv2.putText(img, "Hello HDRS", (10, 50), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 0, 0), 2)
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


def test_health_and_capabilities(client):
    assert client.get("/").status_code == 200
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["database"] == "connected"

    engines = client.get("/api/v1/engines")
    assert engines.status_code == 200
    body = engines.json()
    assert len(body["engines"]) >= 5
    assert "English" in body["languages"]


def test_upload_endpoint(client):
    res = client.post(
        "/api/v1/upload",
        files={"file": ("note.png", io.BytesIO(_png_bytes()), "image/png")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["filename"] == "note.png"
    assert data["stored_filename"] != "note.png"


def test_recognize_and_history_lifecycle(client, monkeypatch):
    import backend.api.recognize as recognize_mod

    monkeypatch.setattr(
        recognize_mod.engine_manager,
        "recognize_pages",
        lambda pages, **_kw: {
            "engine": "TrOCR",
            "model_variant": "microsoft/trocr-base-handwritten",
            "text": "Hello World\nSecond Line",
            "raw_text": "Helo World\nSecond Line",
            "confidence": 91.4,
            "language": "English",
            "page_count": len(pages),
            "detections": 2,
            "boxes": [{"line_number": 1, "x": 10, "y": 10, "width": 100, "height": 20, "text": "Hello World", "confidence": 91.4}],
            "lines": [{"line_number": 1, "x": 10, "y": 10, "width": 100, "height": 20, "text": "Hello World", "confidence": 91.4}],
        },
    )

    res = client.post(
        "/api/v1/recognize",
        files={"file": ("handwriting.png", io.BytesIO(_png_bytes()), "image/png")},
        data={"engine": "TrOCR", "language": "English", "beam_size": "4"},
    )
    assert res.status_code == 200
    ocr = res.json()
    assert ocr["extracted_text"] == "Hello World\nSecond Line"
    assert ocr["raw_text"] == "Helo World\nSecond Line"
    assert ocr["id"] is not None
    assert len(ocr["boxes"]) == 1

    # Verify persisted in history & searchable & editable
    hist = client.get("/api/v1/history").json()
    assert len(hist) == 1
    item_id = hist[0]["id"]

    filtered = client.get("/api/v1/history?q=Second").json()
    assert len(filtered) == 1

    patched = client.patch(f"/api/v1/history/{item_id}", json={"extracted_text": "Edited Text"})
    assert patched.status_code == 200
    assert patched.json()["item"]["extracted_text"] == "Edited Text"

    assert client.delete(f"/api/v1/history/{item_id}").status_code == 200
    assert client.get("/api/v1/history").json() == []


def test_export_endpoints(client):
    payload = {
        "filename": "test_note.png",
        "text": "Sample <OCR> & line\nLine 2",
        "confidence": 88.5,
        "engine": "TrOCR",
        "language": "English",
    }
    for fmt in ("txt", "json", "pdf", "docx", "md"):
        res = client.post(f"/api/v1/export/{fmt}", json=payload)
        assert res.status_code == 200, f"Export {fmt} failed: {res.text}"
        assert len(res.content) > 50
