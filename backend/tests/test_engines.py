"""Unit tests for VisionLLMEngine and EngineManager multi-page aggregation."""
from unittest.mock import MagicMock
import numpy as np
import pytest

from backend.ocr.engine_manager import EngineManager
from backend.ocr.vision_llm_engine import VisionLLMEngine


def test_vision_llm_requires_api_key(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("VISION_API_KEY", raising=False)
    engine = VisionLLMEngine(provider="gemini")
    img = np.full((60, 120, 3), 255, dtype=np.uint8)
    with pytest.raises(ValueError, match="API key"):
        engine.recognize_array(img)


def test_vision_llm_gemini_parses_structured_json(monkeypatch):
    fake_resp = MagicMock()
    fake_resp.ok = True
    fake_resp.json.return_value = {
        "candidates": [
            {
                "content": {
                    "parts": [
                        {
                            "text": '{"text": "Dear Diary,\\nToday was great.", "confidence": 94.0, "lines": [{"text": "Dear Diary,", "confidence": 95}, {"text": "Today was great.", "confidence": 93}]}'
                        }
                    ]
                }
            }
        ]
    }
    monkeypatch.setattr("backend.ocr.vision_llm_engine.requests.post", lambda *_a, **_kw: fake_resp)

    engine = VisionLLMEngine(provider="gemini", api_key="test-key-not-real")
    img = np.full((60, 120, 3), 255, dtype=np.uint8)
    res = engine.recognize_array(img)
    assert res["engine"] == "VisionLLM (gemini)"
    assert "Dear Diary" in res["text"]
    assert len(res["lines"]) == 2
    assert res["confidence"] > 80


def test_engine_manager_recognize_pages_merges_results(monkeypatch):
    mgr = EngineManager()
    dummy_engine = MagicMock()
    dummy_engine.recognize_array.side_effect = [
        {"text": "Page one text", "raw_text": "Page one text", "confidence": 90.0, "boxes": [{"x": 1, "y": 2, "width": 10, "height": 5}], "lines": [{"line_number": 1, "text": "Page one text"}], "detections": 1},
        {"text": "Page two text", "raw_text": "Page two text", "confidence": 80.0, "boxes": [{"x": 3, "y": 4, "width": 10, "height": 5}], "lines": [{"line_number": 1, "text": "Page two text"}], "detections": 1},
    ]
    monkeypatch.setattr(mgr, "get_engine", lambda *_a, **_kw: (dummy_engine, "easyocr", "en"))

    pages = [np.zeros((40, 40, 3), dtype=np.uint8), np.zeros((40, 40, 3), dtype=np.uint8)]
    res = mgr.recognize_pages(pages, engine="EasyOCR", language="English")
    assert res["page_count"] == 2
    assert "--- Page 1 ---" in res["text"]
    assert "--- Page 2 ---" in res["text"]
    assert res["confidence"] == 85.0
    assert res["detections"] == 2
