"""Offline nearest populated place, not an administrative boundary lookup."""

from bisect import bisect_left, bisect_right
from functools import lru_cache
from math import radians, sin, cos, asin, sqrt
from pathlib import Path


@lru_cache(maxsize=1)
def places():
    rows = []
    with (Path(__file__).parents[1] / "data" / "garden_cities.tsv").open(
        encoding="utf8"
    ) as src:
        for line in src:
            if line.startswith("#"):
                continue
            a, b, name, country = line.rstrip("\n").split("\t")
            rows.append((float(a), float(b), name, country))
    return [row[0] for row in rows], rows


def nearest(lat, lon):
    keys, rows = places()
    best = 20.0
    result = None
    for i in range(bisect_left(keys, lat - 0.19), bisect_right(keys, lat + 0.19)):
        a, b, n, c = rows[i]
        h = (
            sin(radians(a - lat) / 2) ** 2
            + cos(radians(lat)) * cos(radians(a)) * sin(radians(b - lon) / 2) ** 2
        )
        km = 12742 * asin(sqrt(min(1, h)))
        if km < best:
            best = km
            result = dict(city=n, country=c, km=round(km, 1))
    return result
