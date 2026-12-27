from decimal import Decimal, localcontext, ROUND_HALF_UP
from typing import Literal, Annotated
from unicodedata import normalize
from pydantic import BaseModel, ConfigDict, Field, model_validator, field_validator

Side = Annotated[Decimal, Field(gt=0, max_digits=9, decimal_places=3)]


def key(name):
    return " ".join(normalize("NFKC", name).casefold().split())


class GardenInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)
    name: str = Field(min_length=1, max_length=80)
    space_type: Literal["balcony", "rooftop", "backyard", "indoor"]
    unit: Literal["ft", "m"]
    length: Side
    width: Side
    sunlight: Decimal = Field(ge=0, le=24, max_digits=4, decimal_places=2)
    water: Literal["low", "medium", "high"]
    method: Literal["pots", "bags", "bed", "mixed"]
    preference: Literal["vegetables", "herbs", "fruits", "mixed", "unsure"]
    experience: Literal["beginner", "intermediate", "experienced"]
    location: str = Field(min_length=1, max_length=120)
    latitude: Decimal | None = Field(default=None, ge=-90, le=90, decimal_places=6)
    longitude: Decimal | None = Field(default=None, ge=-180, le=180, decimal_places=6)
    notes: str = Field(default="", max_length=600)

    @field_validator("name", "location", "notes")
    @classmethod
    def valid_text(cls, value):
        if "\x00" in value:
            raise ValueError("Remove invalid characters.")
        return value

    @model_validator(mode="after")
    def pair(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Provide both GPS coordinates or neither.")
        return self


class GardenEdit(GardenInput):
    version: int = Field(ge=1, strict=True)


def show(n):
    value = format(n, "f")
    return value.rstrip("0").rstrip(".") if "." in value else value


def areas(length, width, unit):
    # One international foot = 0.3048 m exactly. No intermediate rounding.
    with localcontext() as ctx:
        ctx.prec = 40
        a = length * width
        factor = Decimal("0.3048") ** 2
        if unit == "ft":
            return {"ft2": show(a), "m2": show(a * factor), "approx_ft2": False}
        if unit != "m":
            raise ValueError("Expected ft or m")
        feet = (a / factor).quantize(Decimal("0.00000001"), rounding=ROUND_HALF_UP)
        return {"ft2": show(feet), "m2": show(a), "approx_ft2": feet * factor != a}
