"""Integer geometry: 10 million ticks per metre. Never round up a plant count."""

from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, model_validator
from fastapi import HTTPException

M = 10_000_000
CM = M // 100
INCH = 254_000
Size = Annotated[Decimal, Field(ge=0, le=10000, decimal_places=2, allow_inf_nan=False)]


class Strip(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: str = Field(min_length=1, max_length=60)
    shares: int = Field(strict=True, ge=1, le=100)
    minimum_cm: Size = Decimal(0)


class Spec(BaseModel):
    model_config = ConfigDict(extra="forbid")
    garden_version: int = Field(strict=True, ge=1)
    revision: UUID | None = None
    axis: Literal["length", "width"]
    path_cm: Size
    edge_cm: Size
    strips: list[Strip] = Field(min_length=1, max_length=8)

    @model_validator(mode="after")
    def unique(self):
        if len({s.code for s in self.strips}) != len(self.strips):
            raise ValueError("Select each crop once. Use shares to allocate more room.")
        return self


def value(t, scale):
    return format(Decimal(t) / scale, "f")


def plan(g, spec, rules):
    unit = 3_048_000 if g.unit == "ft" else M
    x, y = int(g.length * unit), int(g.width * unit)
    if max(x, y) > 1000 * M:
        raise HTTPException(
            422, "Use a rectangular section up to 1,000 metres per side."
        )
    if spec.axis == "width":
        x, y = y, x
    p = int(spec.path_cm * CM)
    e = int(spec.edge_cm * CM)
    run = x - 2 * e
    span = y - 2 * e - p
    if min(run, span) <= 0:
        raise HTTPException(422, "Path and edge clearance leave no planting space.")
    beds = (
        [(e, span)]
        if not p
        else [(e, span // 2), (e + span // 2 + p, span - span // 2)]
    )
    shares = sum(z.shares for z in spec.strips)
    used = cursor = plants = 0
    zones = []
    for z in spec.strips:
        rule = rules.get(z.code)
        if not rule:
            raise HTTPException(409, "A crop rule changed. Reload the planner.")
        start = e + run * cursor // shares
        cursor += z.shares
        width = e + run * cursor // shares - start
        gap = rule["spacing_inches"] * INCH
        custom = int(z.minimum_cm * CM)
        if g.method != "bed" and not custom:
            raise HTTPException(
                422,
                "Enter the widest container or reserved footprint for each crop in cm.",
            )
        step = max(gap, custom)
        columns = width // step
        grids = []
        count = 0
        for top, height in beds:
            rows = height // step
            count += columns * rows
            grids.append(
                dict(
                    x=start + (width - columns * step) // 2,
                    y=top + (height - rows * step) // 2,
                    columns=columns,
                    rows=rows,
                )
            )
        plants += count
        used += count * step**2
        zones.append(
            dict(
                code=z.code,
                name=rule["name"],
                start=start,
                width=width,
                step=step,
                spacing_cm=value(step, CM),
                count=count,
                grids=grids,
                note=rule["note"],
            )
        )
    total = x * y
    border = total - run * (y - 2 * e)
    areas = dict(
        total=total,
        edge=border,
        path=run * p,
        occupied=used,
        remaining=run * span - used,
    )
    return dict(
        x=x,
        y=y,
        edge=e,
        path=p,
        path_y=e + span // 2,
        zones=zones,
        plants=plants,
        areas={k: value(v, unit**2) for k, v in areas.items()},
        unit=g.unit,
    )
