"""Unit tests for input validators and filename sanitization."""
import numpy as np
import pytest

from backend.utils.constants import MAX_IMAGE_SIZE
from backend.utils.validators import Validator


def test_sanitize_filename_strips_traversal():
    assert Validator.sanitize_filename("../../etc/passwd.png") == "passwd.png"
    assert Validator.sanitize_filename("my notes (page 1).jpg") == "my notes (page 1).jpg"
    assert Validator.sanitize_filename("weird$file@name!.png") == "weird_file_name_.png"


def test_validate_extension():
    assert Validator.validate_extension("scan.PNG") is True
    assert Validator.validate_extension("notes.pdf") is True
    with pytest.raises(ValueError):
        Validator.validate_extension("malware.exe")


def test_validate_size():
    assert Validator.validate_size(1024) is True
    with pytest.raises(ValueError):
        Validator.validate_size(0)
    with pytest.raises(ValueError):
        Validator.validate_size(MAX_IMAGE_SIZE + 1)


@pytest.mark.parametrize("engine", ["TrOCR", "trocr-large", "EasyOCR", "PaddleOCR", "Tesseract", "vision_llm", "auto"])
def test_validate_supported_engines(engine):
    assert Validator.validate_engine(engine) is True


def test_validate_invalid_engine():
    with pytest.raises(ValueError):
        Validator.validate_engine("unknown_ocr")


@pytest.mark.parametrize("lang", ["English", "Hindi", "French", "German", "Spanish", "Arabic", "Chinese", "en", "ar", "zh"])
def test_validate_supported_languages(lang):
    assert Validator.validate_language(lang) is True


def test_validate_dimensions():
    img = np.zeros((32, 64, 3), dtype=np.uint8)
    assert Validator.validate_dimensions(img) is True
    with pytest.raises(ValueError):
        Validator.validate_dimensions(np.zeros((0, 10), dtype=np.uint8))


@pytest.mark.parametrize("fmt", ["pdf", "docx", "txt", "json", "md", "PDF"])
def test_validate_export_formats(fmt):
    assert Validator.validate_export(fmt) is True
