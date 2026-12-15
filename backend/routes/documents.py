import os
from uuid import uuid4
from fastapi import APIRouter, UploadFile, File, HTTPException

router = APIRouter()
UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)
ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".doc", ".docx"}

@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    extension = os.path.splitext(file.filename or "")[1].lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="File type not allowed")
    safe_name = f"{uuid4().hex}{extension}"
    path = os.path.join(UPLOAD_DIR, safe_name)
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File must be 10 MB or smaller")
    with open(path, "wb") as output:
        output.write(content)
    return {
        "message": "Document uploaded successfully",
        "original_filename": file.filename,
        "stored_filename": safe_name
    }
