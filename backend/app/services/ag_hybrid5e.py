"""Independent, development-only CPU screening. No model writes or network calls."""

import hashlib, os, io, threading
from pathlib import Path
from functools import lru_cache
from importlib.util import find_spec
from fastapi import HTTPException
from PIL import Image
from app.services import ag_b0_3d1f8d as base

DIR = Path(__file__).resolve().parents[2] / "models" / "phase5e"
HASHES = {
    "base.onnx": "7171e4e4ee5acb1c31c7776029f871c125e6aeb1bd1804506d36cd9dbd532793",
    "bc.onnx": "1c957e3ffb1da7e88c1ab5e313620ac2e8a4f71c39f08ae3ac119d4c50338aac",
    "gate.onnx": "ace034de66886308715758e8aa04d3054eeeffae0e2ce5fc87623b350552cbb6",
    "heads.npz": "fca74cd3caff8993abacf2de5cc879d2f3d4ec9034a5be51b5b395575df80629",
}
NOTICE = "Research preview only. The score compares a limited list of conditions. Confirm with a crop specialist before taking action."
CROPS = ("Tomato", "Potato")
IDS = {"Tomato": (28, 29, 30, 31, 32, 36, 37), "Potato": (20, 21, 22)}
LOCK = threading.BoundedSemaphore(1)


def enabled(settings):
    return (
        not settings.is_production
        and settings.app_env.lower().strip()
        in {"development", "dev", "local", "test", "testing"}
        and os.environ.get("AEROGREEN_HYBRID_TEST") == "1"
        and base.enabled(False)
        and all((DIR / name).is_file() for name in HASHES)
    )


def validate(settings, crop, part, single, scenario):
    if not enabled(settings):
        raise HTTPException(403, "Hybrid testing is disabled.")
    if crop not in CROPS or part != "Leaf" or not single or scenario:
        raise HTTPException(422, "Select Tomato or Potato and confirm one real leaf.")


def verified(name):
    b = (DIR / name).read_bytes()
    if hashlib.sha256(b).hexdigest() != HASHES[name]:
        raise RuntimeError("Hybrid asset mismatch: " + name)
    return b


@lru_cache(maxsize=3)
def session(tag):
    import onnxruntime as ort

    ort.disable_telemetry_events()
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    opts.inter_op_num_threads = 1
    opts.add_session_config_entry("session.intra_op.allow_spinning", "0")
    return ort.InferenceSession(
        verified(tag + ".onnx"), sess_options=opts, providers=["CPUExecutionProvider"]
    )


@lru_cache(maxsize=1)
def heads():
    import numpy as np

    with np.load(io.BytesIO(verified("heads.npz")), allow_pickle=False) as source:
        return dict(source)


def probs(logits):
    import numpy as np

    if not np.isfinite(logits).all():
        raise ValueError("Invalid output")
    w = np.exp(logits - logits.max())
    return w / w.sum()


def head(name, x):
    import numpy as np

    m = heads()

    def a(key):
        return m[name + "_" + key]

    v = np.clip((x - a("mean")) / a("std"), -5, 5)
    return probs((v @ a("weight").T + a("bias")) / float(a("temperature")))


def run(tag, x):
    import numpy as np

    z, f = session(tag).run(["logits", "features"], {"image": x})
    if not np.isfinite(f).all() or not np.isfinite(z).all():
        raise ValueError("Invalid output")
    return z[0], f[0]


def leaf_input(im):
    import numpy as np

    w, h = im.size
    w, h = (256, int(256 * h / w)) if w <= h else (int(256 * w / h), 256)
    x, y = round((w - 224) / 2), round((h - 224) / 2)
    a = (
        np.asarray(
            im.resize((w, h), Image.Resampling.BILINEAR).crop((x, y, x + 224, y + 224)),
            np.float32,
        )
        / 255
    )
    a = (a - np.array(base.config()["mean"], np.float32)) / np.array(
        base.config()["std"], np.float32
    )
    return np.ascontiguousarray(a.transpose(2, 0, 1)[None])


def check_gate(old, new):
    if new < float(heads()["LeafGate_cut"]):
        raise HTTPException(
            422, "Leaf not confirmed. Centre a single leaf on a plain surface."
        )
    if old < 0.588:
        raise HTTPException(
            422, "The two leaf checks disagree. Try another photo in natural light."
        )


def decision(crop, scores, all_scores):
    import numpy as np

    ids = IDS[crop]
    labels = base.config()["labels"]
    order = np.argsort(-scores)[:3]
    index = ids[int(order[0])]
    best = float(scores[order[0]])
    top = int(all_scores.argmax())
    reason = ""
    if base.crop(labels[top]) != crop:
        reason = "The selected crop does not match the broader crop check. Check the crop or take another photo."
    elif top not in ids:
        reason = "The broader check suggests a condition outside this test. Ask a specialist to review the leaf."
    elif best < 0.60:
        reason = "No clear match. Photograph a different leaf in even daylight."
    review = bool(reason)
    healthy = labels[index].endswith("___healthy")
    disease = base.title(labels[index])
    tomato = crop == "Tomato"
    return dict(
        condition_code="unknown_condition" if review else "hybrid5e_" + str(index),
        condition_name=(
            "Needs review"
            if review
            else ("Looks healthy" if healthy else "Possible " + disease)
        ),
        condition_category=(
            "uncertain" if review else ("healthy" if healthy else "disease")
        ),
        illustrative_score=round(best * 100, 3),
        alternative_conditions=[
            dict(
                name=base.title(labels[ids[int(i)]]),
                category="test",
                note=f"{float(scores[i])*100:.1f}%",
            )
            for i in order
        ],
        recommended_next_steps=[
            reason
            or (
                "Check other leaves for symptoms. A single photo can miss problems."
                if healthy
                else "Compare several leaves and ask a crop specialist to confirm this match."
            )
        ],
        analysis_method="Hybrid test / "
        + ("Tomato 5D" if tomato else "Potato 5BC")
        + " / confirmed crop",
        model_version="hybrid-5e-"
        + ("tomato-0ffab71a" if tomato else "potato-c07ed32a")
        + "-dual",
        data_source="PlantDoc / PlantVillage / Imagenette",
    )


def screen(im, crop):
    import numpy as np

    if crop not in CROPS:
        raise HTTPException(422, "Unsupported crop.")
    base.check_photo(im)
    old, f = run("gate", leaf_input(im))
    check_gate(float(probs(old)[1]), float(head("LeafGate", f)[1]))
    x = base.prepare(im)
    raw, bc = run("bc", x)
    if crop == "Tomato":
        _, ref = run("base", x)

        def norm(v):
            return v / max(float(np.linalg.norm(v)), 1e-12)

        scores = head("Tomato", np.concatenate([norm(ref), norm(bc)]))
    else:
        scores = probs(raw[list(IDS[crop])])
    return decision(crop, scores, raw)


def predict(path, crop):
    if not LOCK.acquire(timeout=3):
        raise HTTPException(429, "A scan is in progress. Please retry.")
    try:
        with Image.open(path) as src:
            return screen(src.convert("RGB"), crop)
    finally:
        LOCK.release()
