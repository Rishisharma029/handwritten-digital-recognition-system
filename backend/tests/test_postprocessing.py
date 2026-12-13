"""Unit tests for text postprocessing and confidence scoring."""
from backend.ocr.confidence import ConfidenceScorer
from backend.ocr.postprocessing import (
    clean_text,
    enhance_text_quality,
    fix_common_ocr_errors,
    merge_hyphenated_words,
)


def test_clean_text_preserves_newlines():
    raw = "Line   one!!\n\nLine   two??"
    assert clean_text(raw, preserve_lines=True) == "Line one!!\nLine two??"


def test_fix_common_ocr_errors_keeps_numbers():
    assert "2026" in fix_common_ocr_errors("Year 2026 and 0 rn")
    assert fix_common_ocr_errors("0 world") == "O world"


def test_merge_hyphenated_words():
    assert merge_hyphenated_words("hand-\nwriting test") == "handwriting test"


def test_enhance_preserves_acronyms_and_lines():
    sample = "AI OCR NASA\nSecond line."
    out = enhance_text_quality(sample, enable_spellcheck=True)
    lines = out.splitlines()
    assert len(lines) == 2
    assert "NASA" in lines[0]


def test_confidence_scorer_penalizes_hallucination():
    scorer = ConfidenceScorer()
    normal = scorer.calculate_confidence("Meeting notes from Monday afternoon.", 0.90)
    hallucinated = scorer.calculate_confidence("o o o o o o o o", 0.90)
    assert normal > hallucinated
    assert scorer.get_confidence_label(normal) in {"Very High", "High"}
