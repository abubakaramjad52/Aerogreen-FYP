"""Secure plant image validation, decoding, preprocessing, and private storage using Pillow."""
from io import BytesIO
from pathlib import Path
import uuid

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_FORMATS = {"JPEG": ("image/jpeg", ".jpg"), "PNG": ("image/png", ".png")}
MAX_UPLOAD_BYTES = 8 * 1024 * 1024  # 8 MB ceiling
MIN_DIMENSION_PX = 64
MAX_STORAGE_DIMENSION = 1600

UPLOAD_ROOT = Path(__file__).resolve().parents[2] / "uploads" / "crop_doctor"
UPLOAD_ROOT.mkdir(parents=True, exist_ok=True)


async def validate_and_store_plant_image(upload: UploadFile) -> dict:
    """
    Validate multipart upload size and real binary image header via Pillow (never trusting
    filename extensions alone), normalize EXIF orientation, store privately under a generated
    UUID filename, and return image metadata + normalized RGB image info.
    """
    raw_bytes = await upload.read()
    file_size = len(raw_bytes)

    if file_size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )

    if file_size > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image exceeds the maximum allowed upload size of {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
        )

    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            detected_format = (img.format or "").upper()
            if detected_format not in ALLOWED_FORMATS:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Unsupported image format. Only valid JPEG and PNG images are accepted.",
                )
            img.verify()

        # Re-open after verify() to apply EXIF orientation and resize oversized camera captures cleanly.
        with Image.open(BytesIO(raw_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            width, height = img.size
            if width < MIN_DIMENSION_PX or height < MIN_DIMENSION_PX:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail=f"Image resolution ({width}x{height}) is too low. Minimum is {MIN_DIMENSION_PX}x{MIN_DIMENSION_PX}px.",
                )

            rgb_img = img.convert("RGB")
            if max(width, height) > MAX_STORAGE_DIMENSION:
                rgb_img.thumbnail((MAX_STORAGE_DIMENSION, MAX_STORAGE_DIMENSION))

            mime_type, ext = ALLOWED_FORMATS[detected_format]
            storage_key = f"{uuid.uuid4().hex}{ext}"
            target_path = UPLOAD_ROOT / storage_key

            if detected_format == "JPEG":
                rgb_img.save(target_path, format="JPEG", quality=86, optimize=True)
            else:
                rgb_img.save(target_path, format="PNG", optimize=True)

            stored_size = target_path.stat().st_size
            final_w, final_h = rgb_img.size

            # Prepare standardized 224x224 RGB preprocessing metadata for future CNN inference pipeline.
            return {
                "storage_key": storage_key,
                "storage_path": str(target_path),
                "original_filename": upload.filename,
                "mime_type": mime_type,
                "file_size_bytes": stored_size,
                "image_width": final_w,
                "image_height": final_h,
                "preprocessed_tensor_shape": [224, 224, 3],
            }
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="File could not be decoded as a valid JPEG or PNG plant image.",
        )


def resolve_private_image_path(storage_key: str) -> Path:
    # Prevent path traversal by forcing pure basename resolution inside UPLOAD_ROOT.
    safe_name = Path(storage_key).name
    return UPLOAD_ROOT / safe_name


def delete_private_image(storage_key: str) -> None:
    path = resolve_private_image_path(storage_key)
    if path.exists() and path.is_file():
        path.unlink(missing_ok=True)
