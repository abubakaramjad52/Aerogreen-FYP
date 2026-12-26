from datetime import datetime, timezone
import json
import uuid

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.database.connection import SessionLocal
from app.gis.crop_suitability import PRELIMINARY_CRITERIA_WEIGHTS, evaluate_crop_suitability
from app.gis.plan_rules import EXTRA
from app.gis.geometry import PolygonValidationError, compute_polygon_metrics
from app.gis.land_cover import analyze_land_cover
from app.gis.soil_analysis import collect_environmental_observations
from app.models.auth import User
from app.models.crops import CropSuitabilityResult
from app.models.gis import (
    EnvironmentalObservation,
    FieldAnalysis,
    LandCoverResult,
    Parcel,
    ParcelVersion,
)
from app.schemas.analytics import (
    AnalysisRunCreateRequest,
    AnalysisRunResponse,
    CropSuitabilityItemResponse,
    EnvironmentalObservationResponse,
    LandCoverItemResponse,
)
from app.services.notification_service import create_notification


def serialize_analysis(run: FieldAnalysis) -> AnalysisRunResponse:
    return AnalysisRunResponse(
        id=run.id,
        parcel_id=run.parcel_id,
        parcel_version_id=run.parcel_version_id,
        status=run.status,
        stage_status=run.stage_status or {},
        crop_conditions=run.crop_conditions,
        geometry_metrics=run.geometry_metrics or {},
        constructed_area_detected=run.constructed_area_detected,
        built_up_percentage=run.built_up_percentage,
        built_up_area_sqm=run.built_up_area_sqm,
        constructed_warning_message=run.constructed_warning_message,
        is_demonstration_data=run.is_demonstration_data,
        data_quality=run.data_quality or {},
        error_message=run.error_message,
        land_cover=[
            LandCoverItemResponse(
                category=lc.category,
                percentage=lc.percentage,
                area_sqm=lc.area_sqm,
                source_dataset=lc.source_dataset,
                dataset_date=lc.dataset_date,
                spatial_resolution_m=lc.spatial_resolution_m,
                valid_coverage_pct=lc.valid_coverage_pct,
                uncertainty_note=lc.uncertainty_note,
                is_demonstration=lc.is_demonstration,
            )
            for lc in (run.land_cover_results or [])
        ],
        environmental_observations=[
            EnvironmentalObservationResponse(
                parameter_key=eo.parameter_key,
                label=eo.label,
                value_numeric=eo.value_numeric,
                value_text=eo.value_text,
                unit=eo.unit,
                depth_interval=eo.depth_interval,
                observation_type=eo.observation_type,
                source_name=eo.source_name,
                reference_period=eo.reference_period,
                limitations=eo.limitations,
                is_available=eo.is_available,
            )
            for eo in (run.environmental_observations or [])
        ],
        crop_suitability=[
            CropSuitabilityItemResponse(
                crop_id=cs.crop_id,
                crop_name=cs.crop_name,
                suitability_category=cs.suitability_category,
                preliminary_score=cs.preliminary_score,
                reasoning=cs.reasoning,
                supporting_factors=cs.supporting_factors or [],
                limiting_factors=cs.limiting_factors or [],
                missing_information=cs.missing_information or [],
                recommended_next_assessment=cs.recommended_next_assessment,
                data_sources=cs.data_sources or [],
                rule_version=cs.rule_version,
            )
            for cs in sorted(run.crop_suitability_results or [], key=lambda row: (
                {"Suitable": 0, "Moderately Suitable": 1, "Unsuitable": 2}.get(row.suitability_category, 3),
                -(row.preliminary_score or 0), row.crop_name))
        ],
        created_at=run.created_at,
        completed_at=run.completed_at,
    )


def create_analysis_job(db: Session, user: User, payload: AnalysisRunCreateRequest) -> FieldAnalysis:
    try:
        metrics = compute_polygon_metrics(payload.geometry, db=db)
    except PolygonValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"message": str(exc), "issues": exc.issues},
        )

    parcel_id = payload.parcel_id
    parcel_version_id = payload.parcel_version_id
    if parcel_id is not None:
        parcel = db.scalar(select(Parcel).where(Parcel.id == parcel_id, Parcel.owner_id == user.id))
        if parcel is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Associated field not found.")
        parcel.analysis_status = "running"
        if parcel_version_id is None:
            current_ver = db.scalar(
                select(ParcelVersion).where(
                    ParcelVersion.parcel_id == parcel.id,
                    ParcelVersion.is_current.is_(True),
                )
            )
            if current_ver:
                parcel_version_id = current_ver.id

    geojson_str = json.dumps(metrics["geojson"])
    run = FieldAnalysis(
        user_id=user.id,
        parcel_id=parcel_id,
        parcel_version_id=parcel_version_id,
        input_geom=func.ST_SetSRID(func.ST_GeomFromGeoJSON(geojson_str), 4326),
        status="queued",
        stage_status={
            "geometry": "completed",
            "land_cover": "pending",
            "environmental": "pending",
            "crop_suitability": "pending",
        },
        crop_conditions=payload.crop_conditions.model_dump() if payload.crop_conditions else None,
        geometry_metrics=metrics,
        data_quality={
            "preliminary_weights": PRELIMINARY_CRITERIA_WEIGHTS,
            "note": "Analysis queued; external geospatial providers are being queried.",
        },
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    return run


async def execute_analysis_job(run_id: uuid.UUID, allow_demo_fallback: bool = True) -> None:
    """
    Background worker that executes land-cover, environmental/soil, and crop-suitability
    stages and persists all results inside PostgreSQL.
    """
    with SessionLocal() as db:
        run = db.scalar(select(FieldAnalysis).where(FieldAnalysis.id == run_id))
        if run is None:
            return

        run.status = "running"
        run.stage_status = {
            "geometry": "completed",
            "land_cover": "running",
            "environmental": "running",
            "crop_suitability": "pending",
        }
        db.commit()

        metrics = run.geometry_metrics or {}
        geojson = metrics.get("geojson")

        try:
            lc_result = await analyze_land_cover(
                polygon_geojson=geojson,
                metrics=metrics,
                allow_demo_fallback=allow_demo_fallback,
            )
            env_result = await collect_environmental_observations(
                metrics=metrics,
                allow_demo_fallback=allow_demo_fallback,
            )

            # Persist land-cover results
            for item in lc_result.get("categories") or []:
                db.add(
                    LandCoverResult(
                        analysis_id=run.id,
                        category=item["category"],
                        percentage=item["percentage"],
                        area_sqm=item["area_sqm"],
                        source_dataset=lc_result.get("source_dataset") or "Unknown",
                        dataset_date=lc_result.get("dataset_date"),
                        spatial_resolution_m=lc_result.get("spatial_resolution_m"),
                        valid_coverage_pct=lc_result.get("valid_coverage_pct"),
                        uncertainty_note=lc_result.get("uncertainty_note"),
                        is_demonstration=bool(lc_result.get("is_demonstration")),
                    )
                )

            # Persist environmental observations
            for obs in env_result.get("observations") or []:
                db.add(EnvironmentalObservation(analysis_id=run.id, **obs))

            # Evaluate transparent rule-based crop suitability
            suitability_items = evaluate_crop_suitability(
                db=db,
                land_cover_summary=lc_result,
                env_summary=env_result,
                conditions=run.crop_conditions,
            )
            for cs in suitability_items:
                db.add(CropSuitabilityResult(analysis_id=run.id, **cs))

            is_demo = bool(lc_result.get("is_demonstration")) or bool(env_result.get("is_demonstration"))
            lc_ok = lc_result.get("status") == "completed"
            env_ok = env_result.get("status") == "completed"

            final_status = "completed" if (lc_ok and env_ok) else ("partial" if (lc_ok or env_ok) else "unavailable")
            run.status = final_status
            run.stage_status = {
                "geometry": "completed",
                "land_cover": lc_result.get("status", "unavailable"),
                "environmental": env_result.get("status", "unavailable"),
                "crop_suitability": "completed",
            }
            run.constructed_area_detected = bool(lc_result.get("constructed_area_detected"))
            run.built_up_percentage = lc_result.get("built_up_percentage")
            run.built_up_area_sqm = lc_result.get("built_up_area_sqm")
            run.constructed_warning_message = lc_result.get("constructed_warning_message")
            run.is_demonstration_data = is_demo
            run.completed_at = datetime.now(timezone.utc)

            missing_inputs = [
                obs["label"] for obs in (env_result.get("observations") or []) if not obs.get("is_available")
            ]
            sources = sorted(
                {
                    obs["source_name"]
                    for obs in (env_result.get("observations") or [])
                    if obs.get("is_available")
                }
            )
            if lc_ok and lc_result.get("source_dataset"):
                sources.append(lc_result["source_dataset"])

            run.data_quality = {
                "sources": sources,
                "dataset_date": lc_result.get("dataset_date"),
                "spatial_resolution_m": lc_result.get("spatial_resolution_m"),
                "valid_land_cover_pct": lc_result.get("valid_coverage_pct"),
                "unknown_land_cover_pct": lc_result.get("unknown_coverage_pct"),
                "resolution_warning": lc_result.get("resolution_warning"),
                "uncertainty_note": lc_result.get("uncertainty_note"),
                "missing_inputs": missing_inputs,
                "is_demonstration_data": is_demo,
                "preliminary_weights": ({**{k: round(v * .7, 4) for k,v in PRELIMINARY_CRITERIA_WEIGHTS.items()}, **EXTRA} if run.crop_conditions else PRELIMINARY_CRITERIA_WEIGHTS),
                "disclaimer": (
                    "Preliminary agricultural planning guidance only. Does not substitute for "
                    "laboratory soil testing, verified irrigation assessment, or legal land surveys."
                ),
            }

            if run.parcel_id:
                parcel = db.scalar(select(Parcel).where(Parcel.id == run.parcel_id))
                if parcel:
                    parcel.analysis_status = final_status

            create_notification(
                db,
                user_id=run.user_id,
                notification_type="analysis_completed",
                title="Land Analysis Ready",
                message=(
                    "Constructed area detected in analyzed polygon. Review warnings and suitability results."
                    if run.constructed_area_detected
                    else "Your polygon land-cover, environmental, and preliminary crop suitability analysis is ready."
                ),
                related_entity_type="field_analysis",
                related_entity_id=str(run.id),
            )
            db.commit()
        except Exception as exc:
            run.status = "failed"
            run.error_message = f"Analysis failed: {type(exc).__name__}"
            run.completed_at = datetime.now(timezone.utc)
            if run.parcel_id:
                parcel = db.scalar(select(Parcel).where(Parcel.id == run.parcel_id))
                if parcel:
                    parcel.analysis_status = "failed"
            db.commit()


def get_analysis_run(db: Session, user: User, run_id: uuid.UUID) -> AnalysisRunResponse:
    run = db.scalar(
        select(FieldAnalysis)
        .options(
            selectinload(FieldAnalysis.land_cover_results),
            selectinload(FieldAnalysis.environmental_observations),
            selectinload(FieldAnalysis.crop_suitability_results),
        )
        .where(FieldAnalysis.id == run_id, FieldAnalysis.user_id == user.id)
    )
    if run is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis run not found.")
    return serialize_analysis(run)


def list_field_analyses(db: Session, user: User, field_id: uuid.UUID) -> list[AnalysisRunResponse]:
    parcel = db.scalar(select(Parcel).where(Parcel.id == field_id, Parcel.owner_id == user.id))
    if parcel is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Field not found.")

    runs = db.scalars(
        select(FieldAnalysis)
        .options(
            selectinload(FieldAnalysis.land_cover_results),
            selectinload(FieldAnalysis.environmental_observations),
            selectinload(FieldAnalysis.crop_suitability_results),
        )
        .where(FieldAnalysis.parcel_id == field_id, FieldAnalysis.user_id == user.id)
        .order_by(FieldAnalysis.created_at.desc())
    ).all()
    return [serialize_analysis(r) for r in runs]
