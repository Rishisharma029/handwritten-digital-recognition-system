"""Postprocessing utilities for OCR output text."""
import logging
import re
from typing import Tuple

try:
    from spellchecker import SpellChecker

    spell = SpellChecker()
    SPELL_AVAILABLE = True
except ImportError:
    spell = None
    SPELL_AVAILABLE = False

logger = logging.getLogger(__name__)

_PUNCT_EDGE_RE = re.compile(r"^([^\w]*)(.*?)([^\w]*)$")

_COMMON_OCR_CORRECTIONS = (
    (re.compile(r"(?<!\d)\b0\b(?!\d)"), "O"),
    (re.compile(r"\bl\b(?=\s+[a-z])"), "I"),
    (re.compile(r"\brn\b"), "m"),
    (re.compile(r"\bvv\b"), "w"),
)


def clean_text(text: str, preserve_lines: bool = True) -> str:
    """Clean OCR output text while optionally preserving line breaks."""
    if not text:
        return ""

    if not preserve_lines:
        collapsed = " ".join(text.split())
        return re.sub(r"[^\w\s.,!?;:'\"()\-\/%&+@#]", "", collapsed).strip()

    cleaned_lines = []
    for line in text.splitlines():
        line_clean = re.sub(r"[^\w\s.,!?;:'\"()\-\/%&+@#]", "", " ".join(line.split())).strip()
        if line_clean:
            cleaned_lines.append(line_clean)
    return "\n".join(cleaned_lines)


def format_paragraphs(text: str, line_threshold: int = 80) -> str:
    """Format short wrapped lines into cohesive paragraphs."""
    if not text:
        return ""
    lines = text.splitlines()
    paragraphs = []
    current_paragraph = []

    for line in lines:
        stripped = line.strip()
        if not stripped:
            if current_paragraph:
                paragraphs.append(" ".join(current_paragraph))
                current_paragraph = []
            continue
        if len(stripped) > line_threshold:
            if current_paragraph:
                paragraphs.append(" ".join(current_paragraph))
                current_paragraph = []
            paragraphs.append(stripped)
        else:
            current_paragraph.append(stripped)

    if current_paragraph:
        paragraphs.append(" ".join(current_paragraph))
    return "\n\n".join(paragraphs)


def fix_common_ocr_errors(text: str) -> str:
    """Fix common character-level OCR confusions without corrupting numbers."""
    if not text:
        return ""
    for pattern, replacement in _COMMON_OCR_CORRECTIONS:
        text = pattern.sub(replacement, text)
    return text


def normalize_whitespace(text: str) -> str:
    """Normalize horizontal whitespace line-by-line without stripping newlines."""
    if not text:
        return ""
    out_lines = []
    for line in text.splitlines():
        line = re.sub(r"[ \t]+", " ", line)
        line = re.sub(r" +([.,!?;:])", r"\1", line)
        line = re.sub(r" +-+ ", "-", line)
        stripped = line.strip()
        if stripped:
            out_lines.append(stripped)
    return "\n".join(out_lines)


def merge_hyphenated_words(text: str) -> str:
    """Merge words split across line breaks by trailing hyphens."""
    if not text:
        return ""
    return re.sub(r"([A-Za-z]+)-\s*\n\s*([A-Za-z]+)", r"\1\2", text)


def _match_case(original: str, replacement: str) -> str:
    """Preserve capitalization style of original token."""
    if original.isupper():
        return replacement.upper()
    if original.istitle():
        return replacement.capitalize()
    return replacement


def correct_spelling(text: str) -> str:
    """Spellcheck lowercase/mixed-case alphabetic tokens while preserving punctuation & acronyms."""
    if not text or not SPELL_AVAILABLE or spell is None:
        return text or ""

    try:
        out_lines = []
        for line in text.splitlines():
            corrected_tokens = []
            for token in line.split(" "):
                if not token:
                    continue
                match = _PUNCT_EDGE_RE.match(token)
                if not match:
                    corrected_tokens.append(token)
                    continue
                prefix, core, suffix = match.groups()
                # Skip short words, numbers, acronyms, and non-alpha tokens
                if len(core) < 3 or not core.isalpha() or core.isupper():
                    corrected_tokens.append(token)
                    continue

                lower_core = core.lower()
                if lower_core in spell:
                    corrected_tokens.append(token)
                    continue

                correction = spell.correction(lower_core)
                if correction and correction != lower_core:
                    fixed = _match_case(core, correction)
                    corrected_tokens.append(f"{prefix}{fixed}{suffix}")
                else:
                    corrected_tokens.append(token)
            out_lines.append(" ".join(corrected_tokens))
        return "\n".join(out_lines)
    except Exception as exc:
        logger.warning("Spell correction failed: %s", exc)
        return text


def enhance_text_quality(text: str, enable_spellcheck: bool = True) -> str:
    """Apply full postprocessing chain while preserving line structure."""
    if not text:
        return ""

    text = merge_hyphenated_words(text)
    text = fix_common_ocr_errors(text)
    text = normalize_whitespace(text)
    if enable_spellcheck:
        text = correct_spelling(text)
    text = clean_text(text, preserve_lines=True)
    return text


def enhance_with_raw(text: str, enable_spellcheck: bool = True) -> Tuple[str, str]:
    """Return `(raw_cleaned, enhanced)` tuple for transparent UI comparison."""
    raw_clean = clean_text(normalize_whitespace(text), preserve_lines=True)
    enhanced = enhance_text_quality(text, enable_spellcheck=enable_spellcheck)
    return raw_clean, enhanced
