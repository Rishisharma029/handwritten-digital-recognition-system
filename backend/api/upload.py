"""Upload API for saving validated documents safely without filename collisions."""
from pathlib import Path
from fastapi import APIRouter, File, HTTPException, UploadFile
from pydantic import BaseModel

from backend.utils.constants import UPLOAD_DIR
from backend.utils.helpers import generate_filename
from backend.utils.validators import Validator

router = APIRouter(prefix="/upload", tags=["Upload"])

UPLOAD_FOLDER = Path(UPLOAD_DIR)
UPLOAD_FOLDER.mkdir(parents=True, exist_ok=True)


class UploadResponse(BaseModel):
    filename: str
    stored_filename: str
    file_path: str
    content_type: str | None = None
    size: int


@router.post("", response_model=UploadResponse)
@router.post("/", response_model=UploadResponse, include_in_schema=False)
async def upload_file(file: UploadFile = File(...)):
    """Validate and persist an uploaded image or PDF file."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file selected")

    safe_name = Validator.sanitize_filename(file.filename)
    try:
        Validator.validate_extension(safe_name)
        content = await file.read()
        Validator.validate_size(len(content))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    stored_name = generate_filename(safe_name)
    UPLOAD_FOLDER.mkdir(parents=True, exist_ok=True)
    destination = UPLOAD_FOLDER / stored_name
    destination.write_bytes(content)

    return UploadResponse(
        filename=safe_name,
        stored_filename=stored_name,
        file_path=str(destination),
        content_type=file.content_type,
        size=len(content),
    )
