#!/usr/bin/env python3
"""Unified CLI for Handwritten & Document OCR via HDRS API or local repository."""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

DEFAULT_API_URL = os.getenv("HDRS_API_URL", "http://localhost:8000").rstrip("/")
SUPPORTED_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff", ".webp", ".pdf"}


def _find_hdrs_repo(explicit_repo: Optional[str]) -> Optional[Path]:
    """Locate the HDRS repository root containing backend/app.py."""
    candidates: List[Path] = []
    if explicit_repo:
        candidates.append(Path(explicit_repo).expanduser().resolve())
    if os.getenv("HDRS_REPO_PATH"):
        candidates.append(Path(os.environ["HDRS_REPO_PATH"]).expanduser().resolve())

    cwd = Path.cwd().resolve()
    candidates.extend([cwd, *cwd.parents])
    here = Path(__file__).resolve()
    candidates.extend(here.parents)

    seen = set()
    for base in candidates:
        if base in seen:
            continue
        seen.add(base)
        if (base / "backend" / "app.py").is_file() and (base / "backend" / "ocr").is_dir():
            return base
    return None


def _venv_python(repo_root: Optional[Path]) -> Optional[Path]:
    """Locate HDRS virtual environment python executable if present."""
    if not repo_root:
        return None
    for sub in (".venv/Scripts/python.exe", "venv/Scripts/python.exe", ".venv/bin/python", "venv/bin/python"):
        candidate = repo_root / sub
        if candidate.is_file():
            return candidate
    return None


def _http_json(url: str, method: str = "GET", data: Optional[bytes] = None, headers: Optional[Dict[str, str]] = None, timeout: int = 120) -> Dict[str, Any]:
    """Perform an HTTP request with stdlib urllib and exponential backoff on 5xx."""
    req_headers = {"User-Agent": "handwritten-ocr-skill/2.0", **(headers or {})}
    last_err: Optional[Exception] = None

    for attempt in range(3):
        req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
                return json.loads(raw)
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            if exc.code >= 500 and attempt < 2:
                time.sleep(1.5 * (2**attempt))
                last_err = RuntimeError(f"HTTP {exc.code} from {url}: {body}")
                continue
            raise RuntimeError(f"HTTP {exc.code} from {url}: {body}") from exc
        except urllib.error.URLError as exc:
            last_err = exc
            if attempt < 2:
                time.sleep(0.8 * (2**attempt))
                continue
            raise ConnectionError(f"Cannot reach {url}: {exc.reason}") from exc

    raise RuntimeError(str(last_err))


def _encode_multipart(fields: Dict[str, str], file_field: str, file_path: Path) -> tuple[bytes, str]:
    """Encode multipart/form-data payload using stdlib only."""
    boundary = f"----HDRSBoundary{uuid.uuid4().hex}"
    chunks: List[bytes] = []

    for key, val in fields.items():
        if val is None:
            continue
        chunks.append(f"--{boundary}\r\n".encode())
        chunks.append(f'Content-Disposition: form-data; name="{key}"\r\n\r\n{val}\r\n'.encode())

    ctype, _ = mimetypes.guess_type(str(file_path))
    ctype = ctype or "application/octet-stream"
    chunks.append(f"--{boundary}\r\n".encode())
    chunks.append(
        f'Content-Disposition: form-data; name="{file_field}"; filename="{file_path.name}"\r\n'
        f"Content-Type: {ctype}\r\n\r\n".encode()
    )
    chunks.append(file_path.read_bytes())
    chunks.append(f"\r\n--{boundary}--\r\n".encode())

    return b"".join(chunks), f"multipart/form-data; boundary={boundary}"


def _api_is_online(api_url: str) -> Optional[Dict[str, Any]]:
    try:
        return _http_json(f"{api_url}/health", timeout=4)
    except Exception:
        return None


def _reexec_in_venv_if_needed(repo_root: Path) -> None:
    """If running outside HDRS venv and backend deps aren't importable, delegate to repo venv."""
    try:
        import fastapi  # noqa: F401
        import cv2  # noqa: F401
        return
    except ImportError:
        pass

    vpy = _venv_python(repo_root)
    if vpy and Path(sys.executable).resolve() != vpy.resolve():
        env = os.environ.copy()
        env["PYTHONPATH"] = f"{repo_root}{os.pathsep}{env.get('PYTHONPATH', '')}".rstrip(os.pathsep)
        proc = subprocess.run([str(vpy), str(Path(__file__).resolve()), *sys.argv[1:]], env=env)
        raise SystemExit(proc.returncode)


def _write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")


def _run_local_recognize(args: argparse.Namespace, repo_root: Path, input_path: Path) -> Dict[str, Any]:
    _reexec_in_venv_if_needed(repo_root)
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))

    from backend.ocr.engine_manager import engine_manager
    from backend.utils.image_loader import load_pages_from_path

    start = time.monotonic()
    pages = load_pages_from_path(str(input_path), max_pages=args.max_pages)
    res = engine_manager.recognize_pages(
        pages,
        engine=args.engine,
        language=args.language,
        gpu=args.gpu,
        spell_check=not args.no_spellcheck,
        preprocess_mode=args.preprocess,
        beam_size=args.beam_size,
        model_variant=args.model_variant,
        vision_provider=args.vision_provider,
    )
    elapsed = round(time.monotonic() - start, 3)
    return {
        "filename": input_path.name,
        "extracted_text": res.get("text", ""),
        "raw_text": res.get("raw_text", ""),
        "confidence": float(res.get("confidence", 0.0)),
        "engine": res.get("engine", args.engine),
        "model_variant": res.get("model_variant", ""),
        "processing_time": elapsed,
        "language": res.get("language", args.language),
        "page_count": int(res.get("page_count", len(pages))),
        "detections": int(res.get("detections", 0)),
        "boxes": res.get("boxes", []),
        "lines": res.get("lines", []),
        "mode": "local",
    }


def _run_api_recognize(args: argparse.Namespace, input_path: Path) -> Dict[str, Any]:
    fields = {
        "engine": args.engine,
        "language": args.language,
        "gpu": str(args.gpu).lower(),
        "auto_save": str(not args.no_save).lower(),
        "beam_size": str(args.beam_size),
        "spell_check": str(not args.no_spellcheck).lower(),
        "preprocess_mode": args.preprocess,
        "max_pages": str(args.max_pages),
    }
    if args.model_variant:
        fields["model_variant"] = args.model_variant
    if args.vision_provider:
        fields["vision_provider"] = args.vision_provider

    body, content_type = _encode_multipart(fields, "file", input_path)
    res = _http_json(
        f"{args.api_url.rstrip('/')}/api/v1/recognize",
        method="POST",
        data=body,
        headers={"Content-Type": content_type},
        timeout=300,
    )
    res["mode"] = "api"
    return res


def cmd_status(args: argparse.Namespace) -> int:
    api_url = args.api_url.rstrip("/")
    health_data = _api_is_online(api_url)
    repo_root = _find_hdrs_repo(args.repo)
    vpy = _venv_python(repo_root)

    engines_data: Any = None
    if health_data:
        try:
            engines_data = _http_json(f"{api_url}/api/v1/engines", timeout=5)
        except Exception:
            pass

    payload = {
        "api_url": api_url,
        "api_online": bool(health_data),
        "health": health_data,
        "capabilities": engines_data,
        "local_repo": str(repo_root) if repo_root else None,
        "local_venv_python": str(vpy) if vpy else None,
    }
    out_path = Path(args.output).resolve()
    _write_json(out_path, payload)
    print(f"Success! Status written to: {out_path}")
    return 0


def cmd_recognize(args: argparse.Namespace) -> int:
    input_path = Path(args.input).expanduser().resolve()
    if not input_path.is_file():
        print(f"Error: input file not found: {input_path}", file=sys.stderr)
        return 1

    api_url = args.api_url.rstrip("/")
    repo_root = _find_hdrs_repo(args.repo)

    use_api = False
    if args.mode == "api":
        use_api = True
    elif args.mode == "auto":
        use_api = _api_is_online(api_url) is not None

    if use_api:
        result = _run_api_recognize(args, input_path)
    else:
        if not repo_root:
            print(
                f"Error: HDRS backend at {api_url} is offline and no local HDRS repo was found. "
                "Start the FastAPI server or pass --repo <path-to-hdrs>.",
                file=sys.stderr,
            )
            return 1
        result = _run_local_recognize(args, repo_root, input_path)

    out_path = Path(args.output).resolve()
    _write_json(out_path, result)

    if args.text_output:
        txt_path = Path(args.text_output).resolve()
        txt_path.parent.mkdir(parents=True, exist_ok=True)
        txt_path.write_text(result.get("extracted_text", ""), encoding="utf-8")

    print(
        f"Success! Engine={result.get('engine')} Confidence={result.get('confidence')}% "
        f"Lines={result.get('detections')} -> {out_path}"
    )
    return 0


def cmd_batch(args: argparse.Namespace) -> int:
    in_dir = Path(args.input_dir).expanduser().resolve()
    if not in_dir.is_dir():
        print(f"Error: input directory not found: {in_dir}", file=sys.stderr)
        return 1

    matched = sorted(
        p for p in in_dir.glob(args.glob) if p.is_file() and p.suffix.lower() in SUPPORTED_EXTS
    )[: args.limit]
    if not matched:
        print(f"Error: no matching files found in {in_dir} with pattern '{args.glob}'", file=sys.stderr)
        return 1

    out_dir = Path(args.output_dir).expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    manifest: List[Dict[str, Any]] = []

    for idx, file_path in enumerate(matched, start=1):
        print(f"[{idx}/{len(matched)}] Processing {file_path.name}...", file=sys.stderr)
        sub_out = out_dir / f"{file_path.stem}.ocr.json"
        sub_txt = out_dir / f"{file_path.stem}.txt"
        ns = argparse.Namespace(**{**vars(args), "input": str(file_path), "output": str(sub_out), "text_output": str(sub_txt)})
        rc = cmd_recognize(ns)
        if rc != 0:
            manifest.append({"file": file_path.name, "status": "failed"})
        else:
            parsed = json.loads(sub_out.read_text(encoding="utf-8"))
            manifest.append(
                {
                    "file": file_path.name,
                    "status": "ok",
                    "confidence": parsed.get("confidence"),
                    "detections": parsed.get("detections"),
                    "json_path": str(sub_out),
                    "text_path": str(sub_txt),
                }
            )

    manifest_path = Path(args.output).resolve()
    _write_json(manifest_path, {"count": len(manifest), "items": manifest})
    print(f"Success! Batch manifest written to: {manifest_path}")
    return 0


def cmd_preprocess(args: argparse.Namespace) -> int:
    repo_root = _find_hdrs_repo(args.repo)
    if not repo_root:
        print("Error: local HDRS repository required for preprocess command (--repo).", file=sys.stderr)
        return 1
    _reexec_in_venv_if_needed(repo_root)
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))

    import cv2
    from backend.ocr.preprocessing import preprocess_image
    from backend.utils.image_loader import load_image_from_path

    img = load_image_from_path(str(Path(args.input).expanduser().resolve()))
    cleaned = preprocess_image(img, mode=args.mode, deskew=not args.no_deskew)
    out_path = Path(args.output).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    ok, buf = cv2.imencode(out_path.suffix or ".png", cleaned)
    if not ok:
        raise RuntimeError(f"Failed to encode image to {out_path}")
    out_path.write_bytes(buf.tobytes())
    print(f"Success! Preprocessed image written to: {out_path}")
    return 0


def cmd_export(args: argparse.Namespace) -> int:
    src = Path(args.input).expanduser().resolve()
    if not src.is_file():
        print(f"Error: input file not found: {src}", file=sys.stderr)
        return 1

    if src.suffix.lower() == ".json":
        payload = json.loads(src.read_text(encoding="utf-8"))
        req_body = {
            "filename": payload.get("filename", src.stem),
            "text": payload.get("extracted_text") or payload.get("text") or "",
            "confidence": float(payload.get("confidence") or 0.0),
            "engine": payload.get("engine", "TrOCR"),
            "language": payload.get("language", "English"),
        }
    else:
        req_body = {
            "filename": src.name,
            "text": src.read_text(encoding="utf-8"),
            "confidence": 100.0,
            "engine": "Manual",
            "language": "English",
        }

    fmt = args.format.lower()
    out_path = Path(args.output).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)

    api_url = args.api_url.rstrip("/")
    repo_root = _find_hdrs_repo(args.repo)

    if _api_is_online(api_url):
        req = urllib.request.Request(
            f"{api_url}/api/v1/export/{fmt}",
            data=json.dumps(req_body).encode("utf-8"),
            headers={"Content-Type": "application/json", "User-Agent": "handwritten-ocr-skill/2.0"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=60) as resp:
            out_path.write_bytes(resp.read())
        print(f"Success! Exported {fmt.upper()} written to: {out_path}")
        return 0

    if not repo_root:
        print("Error: Backend offline and no local HDRS repo found for export.", file=sys.stderr)
        return 1

    _reexec_in_venv_if_needed(repo_root)
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))

    from backend.exports import DocxExporter, JSONExporter, MarkdownExporter, PDFExporter, TxtExporter

    cls_map = {
        "pdf": PDFExporter,
        "docx": DocxExporter,
        "txt": TxtExporter,
        "json": JSONExporter,
        "md": MarkdownExporter,
    }
    exporter = cls_map[fmt](output_dir=str(out_path.parent))
    generated = Path(
        exporter.export(
            filename=req_body["filename"],
            extracted_text=req_body["text"],
            confidence=req_body["confidence"],
            engine=req_body["engine"],
            language=req_body["language"],
        )
    )
    if generated.resolve() != out_path.resolve():
        generated.replace(out_path)
    print(f"Success! Exported {fmt.upper()} written to: {out_path}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Handwritten & Document OCR CLI powered by HDRS v2.0."
    )
    parser.add_argument("--api-url", default=DEFAULT_API_URL, help="FastAPI base URL (default: http://localhost:8000)")
    parser.add_argument("--repo", help="Explicit path to local HDRS repository root")

    sub = parser.add_subparsers(dest="command", required=True)

    p_stat = sub.add_parser("status", help="Check HDRS backend & local repo availability")
    p_stat.add_argument("--output", required=True, help="Write JSON status summary to file")
    p_stat.set_defaults(func=cmd_status)

    def _add_ocr_flags(p: argparse.ArgumentParser) -> None:
        p.add_argument("--engine", default="TrOCR", help="TrOCR, trocr-large, EasyOCR, PaddleOCR, Tesseract, vision_llm, auto")
        p.add_argument("--language", default="English", help="English, Hindi, French, Spanish, German, Arabic, Chinese")
        p.add_argument("--preprocess", default="handwriting", choices=["handwriting", "printed", "light"])
        p.add_argument("--beam-size", type=int, default=4, help="TrOCR beam width (4=accurate, 1=fast)")
        p.add_argument("--max-pages", type=int, default=10, help="Max PDF pages to transcribe")
        p.add_argument("--model-variant", help="Optional HF model ID or Vision LLM model override")
        p.add_argument("--vision-provider", choices=["gemini", "openai"], help="Provider for vision_llm engine")
        p.add_argument("--gpu", action="store_true", help="Enable CUDA/MPS acceleration if available")
        p.add_argument("--no-spellcheck", action="store_true", help="Disable postprocessing spellcheck")
        p.add_argument("--no-save", action="store_true", help="Do not persist result to API history")
        p.add_argument("--mode", default="auto", choices=["auto", "api", "local"], help="Execution mode")

    p_rec = sub.add_parser("recognize", help="Transcribe a single image or multi-page PDF")
    p_rec.add_argument("input", help="Path to image or PDF file")
    p_rec.add_argument("--output", required=True, help="Output JSON file path")
    p_rec.add_argument("--text-output", help="Optional path to also write plain extracted text")
    _add_ocr_flags(p_rec)
    p_rec.set_defaults(func=cmd_recognize)

    p_batch = sub.add_parser("batch", help="Transcribe multiple documents in a folder")
    p_batch.add_argument("input_dir", help="Directory containing images or PDFs")
    p_batch.add_argument("--glob", default="*", help="Filename glob pattern (e.g. '*.jpg')")
    p_batch.add_argument("--limit", type=int, required=True, help="Maximum number of files to process")
    p_batch.add_argument("--output-dir", required=True, help="Directory for per-file outputs")
    p_batch.add_argument("--output", required=True, help="Path for batch manifest JSON")
    _add_ocr_flags(p_batch)
    p_batch.set_defaults(func=cmd_batch)

    p_pre = sub.add_parser("preprocess", help="Run EXIF, shadow removal, deskew, and CLAHE cleanup")
    p_pre.add_argument("input", help="Input image or PDF")
    p_pre.add_argument("--mode", default="handwriting", choices=["handwriting", "printed", "light"])
    p_pre.add_argument("--no-deskew", action="store_true", help="Skip angle deskewing")
    p_pre.add_argument("--output", required=True, help="Output cleaned image path")
    p_pre.set_defaults(func=cmd_preprocess)

    p_exp = sub.add_parser("export", help="Export OCR JSON or text to PDF, DOCX, MD, TXT, or JSON")
    p_exp.add_argument("input", help="OCR JSON result or plain text file")
    p_exp.add_argument("--format", required=True, choices=["pdf", "docx", "txt", "md", "json"])
    p_exp.add_argument("--output", required=True, help="Target output document path")
    p_exp.set_defaults(func=cmd_export)

    return parser


def main() -> int:
    os.environ.setdefault("PYTHONIOENCODING", "utf-8")
    parser = build_parser()
    args = parser.parse_args()
    try:
        return int(args.func(args))
    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
