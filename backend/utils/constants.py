"""Application constants and configuration defaults."""
import os

# ==========================================
# Project Paths
# ==========================================
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

DATA_DIR = os.path.join(BASE_DIR, "data")
UPLOAD_DIR = os.path.join(DATA_DIR, "uploads")
PROCESSED_DIR = os.path.join(DATA_DIR, "processed")
OUTPUT_DIR = os.path.join(BASE_DIR, "outputs")
MODEL_DIR = os.path.join(BASE_DIR, "trained_models")
LOG_DIR = os.path.join(OUTPUT_DIR, "logs")

# ==========================================
# Export Directories
# ==========================================
PDF_OUTPUT = os.path.join(OUTPUT_DIR, "pdf")
DOCX_OUTPUT = os.path.join(OUTPUT_DIR, "docx")
TXT_OUTPUT = os.path.join(OUTPUT_DIR, "txt")
JSON_OUTPUT = os.path.join(OUTPUT_DIR, "json")
MD_OUTPUT = os.path.join(OUTPUT_DIR, "md")

# ==========================================
# Supported File Types
# ==========================================
SUPPORTED_IMAGE_FORMATS = (
    ".jpg",
    ".jpeg",
    ".png",
    ".bmp",
    ".tif",
    ".tiff",
    ".webp",
)
SUPPORTED_DOCUMENT_FORMATS = (".pdf",)
SUPPORTED_EXTENSIONS = SUPPORTED_IMAGE_FORMATS + SUPPORTED_DOCUMENT_FORMATS

# ==========================================
# OCR Engines & Model Presets
# ==========================================
EASYOCR = "easyocr"
TROCR = "trocr"
TROCR_LARGE = "trocr-large"
TROCR_PRINTED = "trocr-printed"
PADDLEOCR = "paddle"
TESSERACT = "tesseract"
VISION_LLM = "vision_llm"

DEFAULT_ENGINE = TROCR

TROCR_MODELS = {
    TROCR: os.getenv("TROCR_MODEL", "microsoft/trocr-base-handwritten"),
    "trocr-base": "microsoft/trocr-base-handwritten",
    "trocr-base-handwritten": "microsoft/trocr-base-handwritten",
    TROCR_LARGE: os.getenv("TROCR_LARGE_MODEL", "microsoft/trocr-large-handwritten"),
    "trocr-large-handwritten": "microsoft/trocr-large-handwritten",
    "trocr-small-handwritten": "microsoft/trocr-small-handwritten",
    TROCR_PRINTED: "microsoft/trocr-base-printed",
    "trocr-base-printed": "microsoft/trocr-base-printed",
}

# ==========================================
# OCR Languages
# ==========================================
DEFAULT_LANGUAGE = "en"

LANGUAGE_ALIASES = {
    "english": "en",
    "en": "en",
    "hindi": "hi",
    "hi": "hi",
    "french": "fr",
    "fr": "fr",
    "german": "de",
    "de": "de",
    "spanish": "es",
    "es": "es",
    "arabic": "ar",
    "ar": "ar",
    "chinese": "zh",
    "zh": "zh",
}

DISPLAY_LANGUAGE_MAP = {
    "en": "English",
    "hi": "Hindi",
    "fr": "French",
    "de": "German",
    "es": "Spanish",
    "ar": "Arabic",
    "zh": "Chinese",
}

SUPPORTED_LANGUAGES = list(DISPLAY_LANGUAGE_MAP.keys())

TESSERACT_LANG_MAP = {
    "en": "eng",
    "hi": "hin",
    "fr": "fra",
    "de": "deu",
    "es": "spa",
    "ar": "ara",
    "zh": "chi_sim",
}

EASYOCR_LANG_MAP = {
    "en": ["en"],
    "hi": ["hi", "en"],
    "fr": ["fr"],
    "de": ["de"],
    "es": ["es"],
    "ar": ["ar", "en"],
    "zh": ["ch_sim", "en"],
}

PADDLE_LANG_MAP = {
    "en": "en",
    "hi": "hi",
    "fr": "fr",
    "de": "german",
    "es": "es",
    "ar": "ar",
    "zh": "ch",
}

# ==========================================
# Image & PDF Settings
# ==========================================
DEFAULT_WIDTH = 1280
DEFAULT_HEIGHT = 720
MAX_IMAGE_SIZE = int(os.getenv("MAX_IMAGE_SIZE_MB", "25")) * 1024 * 1024
MAX_PDF_PAGES = int(os.getenv("MAX_PDF_PAGES", "10"))
JPEG_QUALITY = 95

# ==========================================
# Preprocessing Settings
# ==========================================
THRESHOLD_BLOCK_SIZE = 11
THRESHOLD_CONSTANT = 2
CLAHE_CLIP_LIMIT = 2.0
CLAHE_GRID_SIZE = (8, 8)

# ==========================================
# API Metadata
# ==========================================
API_TITLE = "Handwritten Digital Recognition API"
API_VERSION = "2.0.0"
API_DESCRIPTION = (
    "AI-powered multi-engine OCR platform optimized for multi-line cursive "
    "handwriting, document scanning, and structured export."
)

# ==========================================
# Database & Logging
# ==========================================
DATABASE_NAME = "ocr_history.db"
LOG_FILE = "ocr.log"
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO")

# ==========================================
# Export Formats
# ==========================================
EXPORT_FORMATS = ["pdf", "docx", "txt", "json", "md"]

DIRECTORIES = [
    DATA_DIR,
    UPLOAD_DIR,
    PROCESSED_DIR,
    OUTPUT_DIR,
    PDF_OUTPUT,
    DOCX_OUTPUT,
    TXT_OUTPUT,
    JSON_OUTPUT,
    MD_OUTPUT,
    MODEL_DIR,
    LOG_DIR,
]
