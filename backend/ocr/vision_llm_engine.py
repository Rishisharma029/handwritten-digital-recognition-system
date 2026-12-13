"""Optional Multimodal Vision LLM OCR engine (Gemini & OpenAI compatible)."""
import base64
import json
import logging
import os
import re
from typing import Any, Dict, List, Optional

import cv2
import numpy as np
import requests

from backend.ocr.base import load_bgr_from_path
from backend.ocr.confidence import ConfidenceScorer
from backend.ocr.postprocessing import clean_text, enhance_text_quality
from backend.ocr.preprocessing import ensure_bgr, resize_image

logger = logging.getLogger(__name__)

_SYSTEM_PROMPT = (
    "You are a precision handwriting and document OCR transcription engine. "
    "Transcribe ALL visible text in the image verbatim, preserving exact line breaks, "
    "punctuation, numbers, and capitalization. Do not summarize or paraphrase. "
    'Respond strictly as JSON with keys: "text" (string with \\n line breaks), '
    '"confidence" (number 0-100), and "lines" (array of {"text": string, "confidence": number}).'
)


def _encode_bgr_jpeg(image: np.ndarray, max_dim: int = 2000) -> str:
    """Encode BGR numpy array to base64 JPEG string, resizing oversized scans."""
    bgr = ensure_bgr(image)
    if max(bgr.shape[:2]) > max_dim:
        bgr = resize_image(bgr, width=max_dim, height=max_dim)
    ok, buf = cv2.imencode(".jpg", bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
    if not ok:
        raise ValueError("Failed to encode image for Vision LLM request.")
    return base64.b64encode(buf.tobytes()).decode("ascii")


def _extract_json_payload(raw_content: str) -> Dict[str, Any]:
    """Parse structured OCR JSON from LLM output, falling back gracefully to plain text."""
    text = (raw_content or "").strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", text, re.IGNORECASE)
    if fence_match:
        text = fence_match.group(1).strip()

    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict) and "text" in parsed:
            return parsed
    except json.JSONDecodeError:
        pass

    return {"text": raw_content.strip(), "confidence": 88.0, "lines": []}


class VisionLLMEngine:
    """Optional cloud Vision LLM engine supporting Gemini and OpenAI APIs."""

    def __init__(
        self,
        provider: Optional[str] = None,
        model: Optional[str] = None,
        api_key: Optional[str] = None,
        timeout: int = 60,
    ) -> None:
        self.timeout = timeout
        self.confidence_scorer = ConfidenceScorer(threshold=0.5)

        gemini_key = api_key if provider == "gemini" else os.getenv("GEMINI_API_KEY")
        openai_key = api_key if provider == "openai" else os.getenv("OPENAI_API_KEY")
        generic_key = api_key or os.getenv("VISION_API_KEY")

        resolved_provider = (provider or os.getenv("VISION_PROVIDER") or "").strip().lower()
        if not resolved_provider:
            resolved_provider = "gemini" if (gemini_key or (generic_key and not openai_key)) else "openai"

        self.provider = resolved_provider
        self._api_key = (
            api_key
            or (gemini_key if self.provider == "gemini" else openai_key)
            or generic_key
            or ""
        ).strip()

        if model:
            self.model = model
        elif self.provider == "gemini":
            self.model = os.getenv("GEMINI_VISION_MODEL", "gemini-2.5-flash")
        else:
            self.model = os.getenv("OPENAI_VISION_MODEL", "gpt-4o-mini")

    def recognize_image(
        self,
        image_path: str,
        spell_check: bool = False,
        preprocess_mode: str = "light",
    ) -> Dict[str, Any]:
        """Run Vision LLM OCR on an image path."""
        image = load_bgr_from_path(image_path)
        return self.recognize_array(
            image, spell_check=spell_check, preprocess_mode=preprocess_mode
        )

    def recognize_array(
        self,
        image: np.ndarray,
        spell_check: bool = False,
        preprocess_mode: str = "light",
    ) -> Dict[str, Any]:
        """Send image to configured Vision LLM endpoint and normalize output."""
        if not self._api_key:
            raise ValueError(
                "Vision LLM requires an API key. Set GEMINI_API_KEY / OPENAI_API_KEY "
                "in backend .env or provide an API key in Settings."
            )

        b64_img = _encode_bgr_jpeg(image)
        if self.provider == "gemini":
            raw_content = self._call_gemini(b64_img)
        elif self.provider == "openai":
            raw_content = self._call_openai(b64_img)
        else:
            raise ValueError(f"Unsupported Vision LLM provider: {self.provider}")

        payload = _extract_json_payload(raw_content)
        raw_text = clean_text(str(payload.get("text", "")), preserve_lines=True)
        final_text = (
            enhance_text_quality(raw_text, enable_spellcheck=True)
            if spell_check
            else raw_text
        )

        lines_in = payload.get("lines") or []
        line_entries: List[Dict[str, Any]] = []
        if lines_in and isinstance(lines_in, list):
            for idx, entry in enumerate(lines_in, start=1):
                if isinstance(entry, dict):
                    txt = str(entry.get("text", "")).strip()
                    conf = float(entry.get("confidence", payload.get("confidence", 90.0)))
                else:
                    txt = str(entry).strip()
                    conf = float(payload.get("confidence", 90.0))
                if txt:
                    line_entries.append(
                        {
                            "line_number": idx,
                            "text": txt,
                            "raw_text": txt,
                            "confidence": round(max(0.0, min(100.0, conf)), 2),
                        }
                    )
        else:
            for idx, line in enumerate(final_text.splitlines(), start=1):
                if line.strip():
                    line_entries.append(
                        {
                            "line_number": idx,
                            "text": line.strip(),
                            "raw_text": line.strip(),
                            "confidence": round(float(payload.get("confidence", 90.0)), 2),
                        }
                    )

        model_conf = float(payload.get("confidence", 90.0))
        calibrated = self.confidence_scorer.calculate_confidence(final_text, model_conf)

        return {
            "engine": f"VisionLLM ({self.provider})",
            "model_variant": self.model,
            "text": final_text,
            "raw_text": raw_text,
            "confidence": round(calibrated * 100.0, 2),
            "boxes": [],
            "lines": line_entries,
            "detections": len(line_entries),
        }

    def _call_gemini(self, b64_img: str) -> str:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model}:generateContent?key={self._api_key}"
        )
        body = {
            "contents": [
                {
                    "parts": [
                        {"text": _SYSTEM_PROMPT},
                        {"inline_data": {"mime_type": "image/jpeg", "data": b64_img}},
                    ]
                }
            ],
            "generationConfig": {
                "temperature": 0.1,
                "response_mime_type": "application/json",
            },
        }
        resp = requests.post(url, json=body, timeout=self.timeout)
        if not resp.ok:
            raise RuntimeError(f"Gemini API error ({resp.status_code}): {resp.text[:300]}")
        data = resp.json()
        candidates = data.get("candidates") or []
        if not candidates:
            raise RuntimeError("Gemini API returned no candidates.")
        parts = candidates[0].get("content", {}).get("parts") or []
        return "".join(p.get("text", "") for p in parts)

    def _call_openai(self, b64_img: str) -> str:
        base_url = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
        url = f"{base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }
        body = {
            "model": self.model,
            "temperature": 0.1,
            "messages": [
                {"role": "system", "content": _SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": "Transcribe all text in this image."},
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/jpeg;base64,{b64_img}"},
                        },
                    ],
                },
            ],
        }
        resp = requests.post(url, headers=headers, json=body, timeout=self.timeout)
        if not resp.ok:
            raise RuntimeError(f"OpenAI-compatible API error ({resp.status_code}): {resp.text[:300]}")
        data = resp.json()
        choices = data.get("choices") or []
        if not choices:
            raise RuntimeError("OpenAI-compatible API returned no choices.")
        return choices[0].get("message", {}).get("content", "")
