"""
Transparent, rule-based Preliminary Crop Suitability Assessment Engine.

Design guarantees:
1. Reads agronomic thresholds from PostgreSQL (`crops` + `crop_requirements`).
2. Applies hard built-up land-use exclusions where confirmed by evidence.
3. Never treats missing inputs as zero suitability; instead flags missing inputs
   and returns 'Insufficient Data' when core evidence is inadequate.
4. Clearly labels weights and scores as preliminary planning guidance, never
   guaranteed yield or certified agronomic advice.
"""
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.gis.land_cover import BUILT_UP_DOMINANT_EXCLUSION_PCT, BUILT_UP_WARNING_THRESHOLD_PCT
from app.gis.plan_rules import apply_inputs, plan_factors
from app.models.crops import Crop

# Documented preliminary criteria weights (normalized dynamically across available inputs only).
PRELIMINARY_CRITERIA_WEIGHTS = {
    "soil_ph": 0.28,
    "soil_texture": 0.24,
    "temperature": 0.24,
    "slope": 0.14,
    "land_cover": 0.10,
}

MIN_REQUIRED_CRITERIA = 2


def _score_range(value: float, abs_min: float, opt_min: float, opt_max: float, abs_max: float) -> tuple[float, str]:
    if opt_min <= value <= opt_max:
        return 100.0, "optimal"
    if abs_min <= value < opt_min:
        ratio = (value - abs_min) / max(opt_min - abs_min, 0.001)
        return round(45.0 + 45.0 * ratio, 1), "marginal_low"
    if opt_max < value <= abs_max:
        ratio = (abs_max - value) / max(abs_max - opt_max, 0.001)
        return round(45.0 + 45.0 * ratio, 1), "marginal_high"
    return 10.0, "outside"


def evaluate_crop_suitability(
    db: Session,
    land_cover_summary: dict[str, Any],
    env_summary: dict[str, Any],
    conditions: dict | None = None,
) -> list[dict[str, Any]]:
    crops = db.scalars(select(Crop).options(selectinload(Crop.requirements)).order_by(Crop.name_en)).all()
    values = env_summary.get("summary_values") or {}
    if conditions:
        values = apply_inputs(values, conditions)
    ph_label = "User-provided" if conditions and conditions.get("ph") is not None else "Modelled"
    soil_label = "User-provided" if conditions and conditions.get("soil", "Unknown") != "Unknown" else "Estimated"
    observations = env_summary.get("observations") or []

    sources = sorted(
        {
            obs["source_name"]
            for obs in observations
            if obs.get("is_available") and obs.get("source_name")
        }
    )
    if land_cover_summary.get("source_dataset") and land_cover_summary.get("status") == "completed":
        sources.append(land_cover_summary["source_dataset"])

    built_up_pct = land_cover_summary.get("built_up_percentage")
    is_dominant_built_up = built_up_pct is not None and built_up_pct >= BUILT_UP_DOMINANT_EXCLUSION_PCT
    is_mixed_built_up = (
        built_up_pct is not None
        and BUILT_UP_WARNING_THRESHOLD_PCT <= built_up_pct < BUILT_UP_DOMINANT_EXCLUSION_PCT
    )

    results: list[dict[str, Any]] = []

    for crop in crops:
        if not crop.requirements:
            continue
        req = crop.requirements[0]

        # Hard exclusion: confirmed predominantly constructed/built-up parcel.
        if is_dominant_built_up:
            results.append(
                {
                    "crop_id": crop.id,
                    "crop_name": crop.name_en,
                    "suitability_category": "Unsuitable",
                    "preliminary_score": 0.0,
                    "reasoning": (
                        "Crop cultivation is unsuitable within the identified built-up portion of the "
                        f"selected area (estimated {built_up_pct:.1f}% constructed land)."
                    ),
                    "supporting_factors": [],
                    "limiting_factors": [
                        f"Estimated {built_up_pct:.1f}% built-up / constructed land cover detected.",
                        "Non-agricultural impervious cover prevents standard field cultivation.",
                    ],
                    "missing_information": ["On-site physical boundary verification."],
                    "recommended_next_assessment": (
                        "Redraw the parcel boundary to exclude residential or commercial structures, "
                        "or confirm actual cultivable open area on site."
                    ),
                    "data_sources": sources + [req.reference_source],
                    "rule_version": req.rule_version,
                }
            )
            continue

        weighted_sum = 0.0
        weight_total = 0.0
        evaluated_criteria = 0
        supporting: list[str] = []
        limiting: list[str] = []
        missing: list[str] = [
            "Irrigation source and water quality (canal/tubewell not verified)",
            "Field drainage and waterlogging history (not verified)",
            "Laboratory soil fertility & salinity (EC/NPK) test",
        ]

        # 1. Soil pH
        soil_ph = values.get("soil_ph")
        if soil_ph is not None:
            evaluated_criteria += 1
            score, band = _score_range(soil_ph, req.ph_min, req.ph_opt_min, req.ph_opt_max, req.ph_max)
            w = PRELIMINARY_CRITERIA_WEIGHTS["soil_ph"]
            weighted_sum += score * w
            weight_total += w
            if band == "optimal":
                supporting.append(f"{ph_label} soil pH ({soil_ph}) is within optimal range ({req.ph_opt_min}–{req.ph_opt_max}).")
            elif band in ("marginal_low", "marginal_high"):
                limiting.append(f"{ph_label} soil pH ({soil_ph}) is marginal compared to optimal ({req.ph_opt_min}–{req.ph_opt_max}).")
            else:
                limiting.append(f"{ph_label} soil pH ({soil_ph}) falls outside tolerable bounds ({req.ph_min}–{req.ph_max}).")
        else:
            missing.append("Soil pH measurement")

        # 2. Soil Texture
        texture = values.get("soil_texture")
        if texture:
            evaluated_criteria += 1
            w = PRELIMINARY_CRITERIA_WEIGHTS["soil_texture"]
            if texture in (req.suitable_soil_textures or []):
                weighted_sum += 95.0 * w
                supporting.append(f"{soil_label} soil texture ({texture}) matches preferred textures for {crop.name_en}.")
            else:
                weighted_sum += 45.0 * w
                limiting.append(
                    f"{soil_label} soil texture ({texture}) is less ideal than preferred {', '.join(req.suitable_soil_textures[:3])}."
                )
            weight_total += w
        else:
            missing.append("Soil texture analysis")

        # 3. Temperature
        temp_c = values.get("temperature_c")
        if temp_c is not None:
            evaluated_criteria += 1
            score, band = _score_range(
                temp_c, req.temp_min_c, req.temp_opt_min_c, req.temp_opt_max_c, req.temp_max_c
            )
            w = PRELIMINARY_CRITERIA_WEIGHTS["temperature"]
            weighted_sum += score * w
            weight_total += w
            if band == "optimal":
                supporting.append(
                    f"Observed temperature ({temp_c:.1f}°C) aligns with {crop.name_en} optimal band ({req.temp_opt_min_c}–{req.temp_opt_max_c}°C)."
                )
            elif band in ("marginal_low", "marginal_high"):
                limiting.append(
                    f"Current temperature ({temp_c:.1f}°C) is outside optimal window ({req.temp_opt_min_c}–{req.temp_opt_max_c}°C); verify seasonal sowing calendar ({req.growing_season})."
                )
            else:
                limiting.append(
                    f"Current temperature ({temp_c:.1f}°C) is outside active growth range ({req.temp_min_c}–{req.temp_max_c}°C); check season ({req.growing_season})."
                )
        else:
            missing.append("Local temperature observation")

        # 4. Terrain Slope
        slope_deg = values.get("slope_degrees")
        if slope_deg is not None:
            evaluated_criteria += 1
            w = PRELIMINARY_CRITERIA_WEIGHTS["slope"]
            if slope_deg <= req.max_slope_deg * 0.5:
                weighted_sum += 100.0 * w
                supporting.append(f"Gentle terrain slope ({slope_deg:.1f}°) is well within limit (≤ {req.max_slope_deg}°).")
            elif slope_deg <= req.max_slope_deg:
                weighted_sum += 70.0 * w
                supporting.append(f"Terrain slope ({slope_deg:.1f}°) is acceptable (≤ {req.max_slope_deg}°).")
            else:
                weighted_sum += 15.0 * w
                limiting.append(f"Estimated slope ({slope_deg:.1f}°) exceeds recommended maximum ({req.max_slope_deg}°).")
            weight_total += w
        else:
            missing.append("Terrain elevation and slope")

        # 5. Land-cover compatibility (when evidence is available)
        if land_cover_summary.get("status") == "completed" and (land_cover_summary.get("valid_coverage_pct") or 0) > 0:
            w = PRELIMINARY_CRITERIA_WEIGHTS["land_cover"]
            weight_total += w
            if is_mixed_built_up:
                weighted_sum += 55.0 * w
                limiting.append(
                    f"Mixed-use parcel: ~{built_up_pct:.1f}% built-up area is excluded from cultivation."
                )
            else:
                weighted_sum += 95.0 * w
                supporting.append("Available land-cover evidence shows no dominant constructed-area exclusion.")

        if evaluated_criteria < MIN_REQUIRED_CRITERIA or weight_total <= 0:
            results.append(
                {
                    "crop_id": crop.id,
                    "crop_name": crop.name_en,
                    "suitability_category": "Insufficient Data",
                    "preliminary_score": None,
                    "reasoning": (
                        f"Insufficient environmental evidence ({evaluated_criteria} criteria available) "
                        f"to generate a preliminary suitability score for {crop.name_en}."
                    ),
                    "supporting_factors": supporting,
                    "limiting_factors": limiting,
                    "missing_information": missing,
                    "recommended_next_assessment": (
                        "Obtain a laboratory soil test (pH, EC, texture, organic matter) and verify "
                        "local irrigation availability before planting."
                    ),
                    "data_sources": sources + [req.reference_source],
                    "rule_version": req.rule_version,
                }
            )
            continue

        if conditions:
            extra_sum, extra_weight = plan_factors(crop.code, req, conditions, supporting, limiting, missing)
            weighted_sum = weighted_sum * .70 + extra_sum
            weight_total = weight_total * .70 + extra_weight
        prelim_score = round(weighted_sum / weight_total, 1)

        if prelim_score >= 75.0 and not any("outside tolerable" in lf or "exceeds recommended maximum" in lf for lf in limiting):
            category = "Suitable"
            reasoning = (
                f"{crop.name_en} is provisionally suitable based on available soil, terrain, and temperature "
                f"information (growing season: {req.growing_season}). Irrigation availability and laboratory "
                "soil fertility have not been verified."
            )
        elif prelim_score >= 50.0:
            category = "Moderately Suitable"
            reasoning = (
                f"{crop.name_en} is provisionally moderately suitable with noted limitations. "
                f"Confirm sowing window ({req.growing_season}), irrigation ({req.water_requirement} water demand), "
                "and field soil chemistry."
            )
        else:
            category = "Unsuitable"
            reasoning = (
                f"{crop.name_en} appears provisionally unsuitable under currently observed conditions due to "
                "limiting terrain, soil, or temperature factors."
            )

        if conditions:
            reasoning = (f"{crop.name_en}: {category} under preliminary planning rules. "
                         "Only available factors are included. Check local sowing dates and water supply.")
        results.append(
            {
                "crop_id": crop.id,
                "crop_name": crop.name_en,
                "suitability_category": category,
                "preliminary_score": prelim_score,
                "reasoning": reasoning,
                "supporting_factors": supporting,
                "limiting_factors": limiting,
                "missing_information": missing,
                "recommended_next_assessment": (
                    "Perform a laboratory soil analysis (pH, salinity EC, NPK) and confirm irrigation water "
                    f"supply ({req.water_requirement} requirement) for {req.growing_season}."
                ),
                "data_sources": sources + [req.reference_source] + (["Farmer inputs / prototype planning rules"] if conditions else []),
                "rule_version": "plan-v1" if conditions else req.rule_version,
            }
        )

    # Sort cleanly: Suitable -> Moderately Suitable -> Unsuitable -> Insufficient Data, then descending score.
    order = {"Suitable": 0, "Moderately Suitable": 1, "Unsuitable": 2, "Insufficient Data": 3}
    results.sort(key=lambda r: (order.get(r["suitability_category"], 9), -(r["preliminary_score"] or -1)))
    return results
