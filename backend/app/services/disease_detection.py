"""
Modular Plant Disease Detection service.

Kept logically separate from Nutrient Deficiency Detection because infectious plant
disease datasets (e.g. fungal/bacterial/viral lesions) are distinct from nutrient
deficiency physiology and require separate training datasets and validation metrics.
"""
from typing import Any


def detect_plant_disease_demo(
    scenarios: dict[str, Any],
    scenario_key: str | None,
    image_meta: dict[str, Any],
) -> dict[str, Any] | None:
    """
    Placeholder interface for a future TensorFlow / PyTorch CNN plant disease classifier.
    In FYP demonstration mode, returns structured disease output ONLY when a verified
    disease demonstration scenario is explicitly matched — never guesses on arbitrary photos.
    """
    if scenario_key == "early_blight" and "early_blight" in scenarios:
        result = dict(scenarios["early_blight"])
        result["analysis_method"] = (
            "Modular Disease Pipeline (Demonstration Engine — Ready for CNN Transfer Learning; "
            f"Pillow RGB {image_meta['image_width']}x{image_meta['image_height']} → 224x224)"
        )
        result["model_version"] = "demo-disease-v1.0 (no-ml-weights)"
        return result
    return None
