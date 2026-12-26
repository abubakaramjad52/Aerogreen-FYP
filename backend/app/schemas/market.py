import base64
from datetime import date
from decimal import Decimal
from io import BytesIO
from typing import Annotated
from uuid import UUID
from PIL import Image, ImageOps
from pydantic import BaseModel, ConfigDict, Field

Amount = Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=2)]
Photo = Annotated[str, Field(min_length=4, max_length=1_400_000)]


class Offer(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)
    crop_id: UUID
    quantity_kg: Amount
    price_kg: Amount
    area: str = Field(min_length=2, max_length=100)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    description: str = Field(default="", max_length=800)
    quality: str = Field(default="", max_length=60)
    delivery: bool = False
    harvest: date | None = None
    photos: list[Photo] = Field(default_factory=list, max_length=3)
    share_contact: bool


class Flag(BaseModel):
    reason: str = Field(min_length=3, max_length=300)
    model_config = ConfigDict(str_strip_whitespace=True)


def clean_photos(items):
    """Decode, bound pixel counts, re-encode without location/EXIF metadata."""
    photos, cover = [], None
    for data in items:
        try:
            with Image.open(
                BytesIO(base64.b64decode(data, validate=True)), formats=["JPEG", "PNG", "WEBP"]
            ) as src:
                if src.width * src.height > 6_000_000:
                    raise ValueError()
                pic = ImageOps.exif_transpose(src).convert("RGB")
                pic.info.clear()
                for size in ([1080, 180] if not photos else [1080]):
                    pic.thumbnail((size, size))
                    buf = BytesIO()
                    pic.save(buf, "JPEG", quality=78)
                    encoded = base64.b64encode(buf.getvalue()).decode("ascii")
                    if size == 180:
                        cover = encoded
                    else:
                        photos.append(encoded)
        except (ValueError, OSError, SyntaxError, Image.DecompressionBombError) as exc:
            raise ValueError("Choose a smaller JPEG, PNG or WebP photo.") from exc
    return photos, cover
