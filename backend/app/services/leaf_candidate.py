"""Local candidate 01. Never import the ML runtime on the pilot path."""
from hashlib import sha256
from io import BytesIO
import json
import math
from pathlib import Path
from zipfile import ZipFile

from PIL import Image, ImageFilter, ImageStat

ARCHIVE = "9706fdae9d95f832f764879665fb59661c876b2bbbc28d0da346b4764a08b45e"
CHECKPOINT = "3d1f8d812165dd52883f17be6d49d1916afb1900236c6713ba7e765f80b68ecb"
VERSION = "candidate_01_full_" + CHECKPOINT[:12]
CROPS = ("Apple", "Blueberry", "Cherry", "Corn", "Grape", "Orange", "Peach",
         "Bell pepper", "Potato", "Raspberry", "Soybean", "Squash", "Strawberry", "Tomato")
DISCLAIMER = (
    "Experimental candidate. Not field validated. Scores are uncalibrated matches "
    "among 38 classes. Cannot reliably identify non-leaf photos, multiple leaves "
    "or unsupported problems. Confirm with a crop specialist."
)


def read_archive(path):
    # Verify the same bytes we consume. Never extract files or load archive code.
    with Path(path).open("rb") as source:
        data = source.read(24 * 1024 * 1024)
    if sha256(data).hexdigest() != ARCHIVE:
        raise ValueError("Unexpected candidate archive")
    with ZipFile(BytesIO(data)) as archive:
        config = json.loads(archive.read("config.json"))
        weights = archive.read("best.pt")
    if sha256(weights).hexdigest() != CHECKPOINT:
        raise ValueError("Unexpected checkpoint")
    return config, weights


def quality_warnings(image):
    warnings = []
    if min(image.size) < 256:
        warnings.append("Low resolution. Use a photo at least 256 pixels on each side.")
    gray = image.convert("L")
    brightness = ImageStat.Stat(gray).mean[0]
    if brightness < 45:
        warnings.append("Very dark image. Try brighter, even daylight.")
    elif brightness > 215:
        warnings.append("Very bright image. Try softer light without glare.")
    gray.thumbnail((512, 512))
    if min(gray.size) >= 5:
        edges = gray.filter(ImageFilter.FIND_EDGES).crop((1, 1, gray.width-1, gray.height-1))
        if ImageStat.Stat(edges).rms[0] < 10:
            warnings.append("Little edge detail. The photo may be blurry. Check focus.")
    return warnings


def probabilities(image, weights):
    import torch
    from torchvision.models import EfficientNet_B0_Weights, efficientnet_b0

    model = efficientnet_b0(weights=None, num_classes=38)
    state = torch.load(BytesIO(weights), map_location="cpu", weights_only=True)
    model.load_state_dict(state["net"], strict=True)
    model.eval()
    # The archive specifies this evaluation preset, including bicubic interpolation.
    transform = EfficientNet_B0_Weights.IMAGENET1K_V1.transforms()
    with torch.inference_mode():
        return model(transform(image).unsqueeze(0)).softmax(dim=1)[0].tolist()


def predict(path, crop, archive):
    config, weights = read_archive(archive)
    with Image.open(path) as source:
        image = source.convert("RGB")
    warnings = quality_warnings(image)
    scores = probabilities(image, weights)
    if (
        len(scores) != len(config["labels"])
        or not all(0 <= p <= 1 for p in scores)
        or not math.isclose(sum(scores), 1, abs_tol=1e-5)
    ):
        raise ValueError("Invalid candidate output")

    ranked = []
    for index in sorted(range(len(scores)), key=scores.__getitem__, reverse=True)[:3]:
        label = config["labels"][index]
        plant, condition = label.split("___")
        plant = "Bell pepper" if plant == "Pepper,_bell" else plant.split("_(")[0]
        ranked.append(dict(label=label, crop=plant, name=condition.strip("_").replace("_", " "),
                           score_percent=scores[index] * 100, category="Experimental",
                           note="Uncalibrated model score"))
    top = ranked[0]
    code = "candidate_review"
    if crop != top["crop"]:
        title = "Crop mismatch · review your selection"
    elif top["score_percent"] < 100 * config["threshold"]:
        title = "No clear match · below 60%"
    elif warnings:
        title = "Review photo quality before interpreting scores"
    else:
        title = f'{crop} · {top["name"]}'
        code = "candidate_match"
    return dict(
        condition_code=code,
        condition_name=title, condition_category="Experimental · not field validated",
        alternative_conditions=ranked, illustrative_score=top["score_percent"],
        analysis_method="EfficientNet-B0 · 38 classes", model_version=VERSION,
        data_source=config["dataset"], recommended_next_steps=warnings,
        visible_symptoms=[], possible_causes=[],
    )
