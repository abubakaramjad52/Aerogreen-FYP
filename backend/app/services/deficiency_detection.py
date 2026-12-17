"""
Modular Nutrient Deficiency Detection service.

Logically separated from infectious disease detection so future ML integration can
load a dedicated nutrient-deficiency classifier trained on soil/tissue-verified leaf
datasets without conflating abiotic deficiencies with infectious pathogens.
"""
from typing import Any

DEFICIENCY_SCENARIOS = {"nitrogen_deficiency", "magnesium_deficiency"}


def detect_nutrient_deficiency_demo(
    scenarios: dict[str, Any],
    scenario_key: str | None,
    image_meta: dict[str, Any],
) -> dict[str, Any] | None:
    """
    Placeholder interface for a future dedicated nutrient-deficiency ML classifier.
    Returns deterministic Scenarios A & B only when explicitly selected/matched.
    """
    if scenario_key in DEFICIENCY_SCENARIOS and scenario_key in scenarios:
        result = dict(scenarios[scenario_key])
        result["analysis_method"] = (
            "Modular Nutrient Deficiency Pipeline (Demonstration Engine — Separate from Disease CNN; "
            f"Pillow RGB {image_meta['image_width']}x{image_meta['image_height']} → 224x224)"
        )
        result["model_version"] = "demo-deficiency-v1.0 (no-ml-weights)"
        return result
    return None
