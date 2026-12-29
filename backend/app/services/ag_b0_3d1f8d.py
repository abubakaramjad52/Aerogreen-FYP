"""Opt-in local screening only. Imports for inference stay off the pilot path."""

import hashlib, json, os, threading
from pathlib import Path
from functools import lru_cache
from fastapi import HTTPException
from PIL import Image
from importlib.util import find_spec

BASE = Path(__file__).resolve().parents[2] / "models"
META = BASE / "ag_b0_3d1f8d.json"
MODEL = BASE / "ag_b0_3d1f8d.onnx"
VERSION = "b0-test-3d1f8d812165"
NOTICE = "EfficientNetB0 test · PlantVillage only. Field performance is unverified. Confirm with a crop specialist before treatment."
LOCK = threading.BoundedSemaphore(1)


def enabled(production):
    return (
        not production
        and os.getenv("AEROGREEN_B0_TEST") == "1"
        and MODEL.is_file()
        and META.is_file()
        and find_spec("onnxruntime") is not None
    )


def crop(label):
    return (
        label.split("___")[0]
        .split("_(")[0]
        .replace("Pepper,_bell", "Bell pepper")
        .replace("Corn", "Maize")
    )


def title(label):
    return (
        label.split("___")[1]
        .replace("_", " ")
        .replace("Haunglongbing", "Huanglongbing")
        .strip()
        .capitalize()
    )


@lru_cache(maxsize=1)
def config():
    b = META.read_bytes()
    if (
        hashlib.sha256(b).hexdigest()
        != "35abfc36c8eecac66ae88f9a2d175125aba47f25d51ad9ecdf78753f3f93f165"
    ):
        raise HTTPException(
            503, "Test configuration changed. Reinstall the test package."
        )
    return json.loads(b)


def crops():
    return sorted(set(map(crop, config()["labels"])))


def validate_request(production, engine, scenario, part, plant, confirmed):
    if engine == "pilot":
        return
    if engine != "b0":
        raise HTTPException(422, "Unknown model.")
    if not enabled(production):
        raise HTTPException(403, "B0 testing is off or unavailable.")
    if scenario or part != "Leaf" or not confirmed:
        raise HTTPException(422, "Use a real photo and confirm one whole leaf.")
    if plant and plant not in crops():
        raise HTTPException(422, "This crop is outside the test set.")


@lru_cache(maxsize=1)
def session():
    import onnxruntime as ort

    b = MODEL.read_bytes()
    if hashlib.sha256(b).hexdigest() != config()["sha256"]:
        raise HTTPException(503, "Test model checksum mismatch.")
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    opts.inter_op_num_threads = 1
    return ort.InferenceSession(
        b, sess_options=opts, providers=["CPUExecutionProvider"]
    )


def prepare(im):
    import numpy as np

    w, h = im.size
    size = config()["resize"]
    w, h = (size, int(size * h / w)) if w <= h else (int(size * w / h), size)
    x, y = round((w - 224) / 2), round((h - 224) / 2)
    pic = im.resize((w, h), Image.Resampling.BICUBIC).crop((x, y, x + 224, y + 224))
    a = np.asarray(pic, dtype=np.float32) / 255
    a = (a - np.array(config()["mean"], np.float32)) / np.array(
        config()["std"], np.float32
    )
    return np.ascontiguousarray(a.transpose(2, 0, 1)[None])


def check_photo(im):
    import numpy as np

    def reject(msg):
        raise HTTPException(422, msg)

    if min(im.size) < 224:
        reject("Too small. Use a photo at least 224 pixels on each side.")
    if max(im.size) > 2 * min(im.size):
        reject("Crop the photo closer to a square and centre one leaf.")
    thumb = im.resize((256, 256), Image.Resampling.BILINEAR)
    g = np.asarray(thumb.convert("L"), np.float32)
    if g.mean() < 32 or (g < 18).mean() > 0.8:
        reject("Too dark. Try indirect daylight.")
    if g.mean() > 233 or (g > 246).mean() > 0.8:
        reject("Too bright. Avoid flash and glare.")
    lap = 4 * g[1:-1, 1:-1] - g[2:, 1:-1] - g[:-2, 1:-1] - g[1:-1, 2:] - g[1:-1, :-2]
    if g.std() < 9 or lap.var() < 10:
        reject("Not enough detail. Tap the leaf to focus and hold still.")
    # Weak colour and separation cues only. Never infer a confirmed leaf count.
    h, s, v = np.asarray(thumb.convert("HSV")).transpose(2, 0, 1)
    mask = ((h < 116) | (h > 233)) & (s > 38) & (v > 35)
    if mask[40:-40, 40:-40].mean() < 0.12:
        reject(
            "No clear leaf colour in the centre. Use one leaf on a plain background."
        )
    for axis in (0, 1):
        line = mask.mean(axis)
        if any(
            line[:i].mean() > 0.18
            and line[i + 10 :].mean() > 0.18
            and line[i : i + 10].max() < 0.04
            for i in range(52, 195, 4)
        ):
            reject("Possibly several leaves. Frame just one whole leaf and retry.")


def describe(scores, plant):
    import numpy as np

    labels = config()["labels"]
    order = np.argsort(-scores)[:3]
    label = labels[order[0]]
    best = crop(label)
    score = float(scores[order[0]])
    code = "b0_" + str(int(order[0]))
    name = title(label)
    cat = "healthy" if name == "Healthy" else "disease"
    reason = ""
    if plant and plant != best:
        reason = f"You chose {plant}. The model suggested {best}. Check the crop and try another photo."
    elif score < config()["threshold"]:
        reason = "No match reached the 60% test threshold. Try another angle."
    elif sum(crop(l) == best for l in labels) == 1:
        reason = f"Only one class is available for {best}. This test cannot distinguish healthy from affected leaves."
    elif not plant:
        reason = f"Confirm the suggested crop ({best}) or choose another crop before interpreting scores."
    if reason:
        code, name, cat = "unknown_condition", "Needs review", "uncertain"
    steps = [
        reason
        or (
            "Other conditions may still be present. Check other leaves."
            if cat == "healthy"
            else "Compare symptoms on other leaves and ask a crop specialist to verify this match."
        )
    ]
    return dict(
        plant=plant or best,
        condition_code=code,
        condition_name=name,
        condition_category=cat,
        illustrative_score=round(score * 100, 3),
        alternative_conditions=[
            dict(
                name=crop(labels[i]) + " · " + title(labels[i]),
                category="test",
                note=f"{float(scores[i])*100:.2f}%",
            )
            for i in order
        ],
        analysis_method="EfficientNetB0 CPU / "
        + ("user-selected crop" if plant else "suggested crop"),
        model_version=VERSION,
        data_source="PlantVillage",
        recommended_next_steps=steps,
        preventive_guidance=["Keep a dated photo to track changes."],
        visible_symptoms=["Symptoms were not independently verified."],
        possible_causes=["No cause confirmed."],
    )


def predict(path, plant):
    import numpy as np

    if not LOCK.acquire(timeout=3):
        raise HTTPException(429, "Test model busy. Retry shortly.")
    try:
        with Image.open(path) as src:
            im = src.convert("RGB")
            check_photo(im)
            # AG leaf filter 3E
            from app.services.ag_gate3e import require_leaf
            filtered = require_leaf(im)
            x = prepare(im)
        logits = session().run(["logits"], {"image": x})[0][0]
        if logits.shape != (38,) or not np.isfinite(logits).all():
            raise HTTPException(503, "Invalid test output.")
        weights = np.exp(logits - logits.max())
        result = describe(weights / weights.sum(), plant)
        if filtered:
            result["model_version"] += "+gate-f039252f"
            result["analysis_method"] += " / leaf filter"
        return result
    finally:
        LOCK.release()
