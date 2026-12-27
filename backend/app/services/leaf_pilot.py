"""Portable experimental classifier. No executable model files."""

import json, math
from pathlib import Path
from functools import lru_cache
from PIL import Image, ImageFilter, ImageOps, ImageStat

MODEL = Path(__file__).resolve().parents[2] / "models" / "leaf-pilot.json"
CROPS = ("Tomato", "Potato")
NAMES = {
    "healthy": "Healthy-looking leaf",
    "early_blight": "Possible early blight",
    "late_blight": "Possible late blight",
}


def features(im):
    rgb = (
        ImageOps.exif_transpose(im)
        .convert("RGB")
        .resize((128, 128), Image.Resampling.BILINEAR)
    )
    out = []
    for patch in (rgb, rgb.crop((24, 24, 104, 104))):
        gray = patch.convert("L")
        edge = gray.filter(ImageFilter.FIND_EDGES).crop(
            (2, 2, gray.width - 2, gray.height - 2)
        )
        for band in (*patch.split(), *patch.convert("HSV").split(), edge):
            h = band.histogram()
            out.extend(sum(h[j : j + 16]) / sum(h) for j in range(0, 256, 16))
            stats = ImageStat.Stat(band)
            out.extend([stats.mean[0] / 255, stats.stddev[0] / 255])
    return out


def scores(f, trees):
    probs = [0.0] * 3
    for tree in trees:
        i = 0
        for _ in range(32):
            node = tree[i]
            if len(node) == 3:
                for j, n in enumerate(node):
                    probs[j] += n / len(trees)
                break
            field, cut, left, right = node
            i = left if f[field] <= cut else right
        else:
            raise ValueError("Invalid tree")
    if (
        not all(math.isfinite(p) and 0 <= p <= 1.00001 for p in probs)
        or abs(sum(probs) - 1) > 1e-5
    ):
        raise ValueError("Invalid scores")
    return probs


@lru_cache(maxsize=1)
def read_model(path, mtime):
    data = json.loads(path.read_text())
    if data.get("schema") != "ag-leaf-1" or data.get("labels") != list(NAMES):
        raise ValueError("Wrong model format")
    return data


def predict(path, crop, part):
    data = read_model(MODEL, MODEL.stat().st_mtime_ns)
    result = dict(
        condition_code="unknown_condition",
        condition_name="Uncertain result",
        condition_category="Inconclusive",
        analysis_method="Pilot · Leaf colour and texture · Random forest",
        model_version=data["version"],
        data_source=data["source"],
        recommended_next_steps=[
            "Choose Tomato or Potato and Leaf. Use a clear photo of one leaf."
        ],
    )
    if part != "Leaf" or crop not in CROPS:
        return result
    with Image.open(path) as im:
        if ImageStat.Stat(im.convert("L")).stddev[0] < 5:
            result["recommended_next_steps"] = [
                "Use better lighting and keep the entire leaf in focus."
            ]
            return result
        p = scores(features(im), data["models"][crop])
    best = max(p)
    result["illustrative_score"] = round(min(best, 1) * 100, 2)
    if best < 0.60:
        result["recommended_next_steps"] = [
            "Retake the photo in natural light. Ask a crop specialist if symptoms persist."
        ]
        return result
    code = data["labels"][p.index(best)]
    advice = data["guidance"][code]
    result.update(
        condition_code=code,
        condition_name=NAMES[code],
        condition_category=(
            "Healthy appearance" if code == "healthy" else "Possible disease"
        ),
        recommended_next_steps=advice["steps"],
        preventive_guidance=advice["prevention"],
    )
    return result
