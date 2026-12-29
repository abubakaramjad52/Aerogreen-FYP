# AeroGreen Hybrid5E 01
import json
from pathlib import Path
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.auth import User
from app.models.crop_doctor import (
    CropDoctorReport,
    CropDoctorScan,
    NutrientDeficiency,
    PlantDisease,
)
from app.schemas.crop_doctor import (
    CropDoctorReportResponse,
    NutrientDeficiencyResponse,
    PlantDiseaseResponse,
    SaveReportRequest,
)
from app.services.deficiency_detection import detect_nutrient_deficiency_demo
from app.services.disease_detection import detect_plant_disease_demo
from app.services.image_processing import (
    delete_private_image,
    resolve_private_image_path,
    validate_and_store_plant_image,
)
from app.services.notification_service import create_notification, record_audit_log

router = APIRouter(prefix="/crop-doctor", tags=["AI Crop Doctor"])

DEMO_DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "demo_diagnosis.json"
VALID_AFFECTED_PARTS = {"Leaf", "Stem", "Fruit", "Flower", "Whole Plant"}
DEMO_SCENARIO_KEYS = {
    "nitrogen_deficiency",
    "magnesium_deficiency",
    "early_blight",
    "healthy_plant",
    "unknown_condition",
}


def _load_demo_catalog() -> dict:
    with open(DEMO_DATA_PATH, "r", encoding="utf-8") as fh:
        return json.load(fh)


def _serialize_report(report: CropDoctorReport) -> CropDoctorReportResponse:
    scan = report.scan
    return CropDoctorReportResponse(
        id=report.id,
        scan_id=report.scan_id,
        image_endpoint=f"/api/v1/crop-doctor/scans/{report.scan_id}/image",
        image_width=scan.image_width if scan else None,
        image_height=scan.image_height if scan else None,
        mime_type=scan.mime_type if scan else None,
        plant_type=report.plant_type,
        affected_part=report.affected_part,
        symptom_description=scan.symptom_description if scan else None,
        condition_code=report.condition_code,
        condition_name=report.condition_name,
        condition_category=report.condition_category,
        alternative_conditions=report.alternative_conditions or [],
        confidence_score=report.confidence_score,
        is_illustrative_score=report.is_illustrative_score,
        severity=report.severity,
        visible_symptoms=report.visible_symptoms or [],
        possible_causes=report.possible_causes or [],
        recommended_next_steps=report.recommended_next_steps or [],
        preventive_guidance=report.preventive_guidance or [],
        analysis_mode=report.analysis_mode,
        analysis_method=report.analysis_method,
        model_version=report.model_version,
        data_source=report.data_source,
        disclaimer=report.disclaimer,
        is_saved=report.is_saved,
        user_notes=report.user_notes,
        created_at=report.created_at,
    )


# AeroGreen B0 opt-in v1
from app.services import ag_b0_3d1f8d

from app.services import ag_hybrid5e as hybrid5e

@router.get("/candidate-status")
def candidate_status(current_user: User = Depends(get_current_user)):
    active = ag_b0_3d1f8d.enabled(get_settings().is_production)
    return {"hybrid": hybrid5e.enabled(get_settings()), "enabled": active, "crops": ag_b0_3d1f8d.crops() if active else []}


@router.post("/analyze", response_model=CropDoctorReportResponse, status_code=status.HTTP_201_CREATED)
async def analyze_plant_image(
    image: UploadFile = File(...),
    plant_type: str | None = Form(default=None),
    affected_part: str | None = Form(default=None),
    symptom_description: str | None = Form(default=None),
    model: str = Form(default="pilot"),
    demo_scenario: str | None = Form(default=None),
    engine: str = Form("pilot"),
    single_leaf: bool = Form(False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if affected_part and affected_part.strip() and affected_part.strip() not in VALID_AFFECTED_PARTS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Invalid affected_part. Allowed values: {', '.join(sorted(VALID_AFFECTED_PARTS))}.",
        )

    if model not in ("pilot", "candidate_01"):
        raise HTTPException(422, "Unknown model selection.")
    candidate = model == "candidate_01"
    if candidate:
        from app.services import leaf_candidate

        settings = get_settings()
        if settings.app_env.lower() not in ("development", "test") or not settings.leaf_candidate_archive:
            raise HTTPException(403, "Experimental candidate is disabled.")
        if demo_scenario or (affected_part or "").strip() != "Leaf" or (plant_type or "").strip() not in leaf_candidate.CROPS:
            raise HTTPException(422, "Confirm a listed crop and Leaf without a demo scenario.")

    if engine == "hybrid5e":
        hybrid5e.validate(get_settings(), plant_type, affected_part, single_leaf, demo_scenario)
    else:
        ag_b0_3d1f8d.validate_request(get_settings().is_production, engine, demo_scenario,
                                    affected_part, plant_type, single_leaf)
    image_meta = await validate_and_store_plant_image(image)
    from app.services import leaf_pilot
    from starlette.concurrency import run_in_threadpool
    explicit=(demo_scenario or "").strip().lower()
    demo=not get_settings().is_production and explicit in DEMO_SCENARIO_KEYS
    mode="demonstration" if demo else "ml_model"
    resolved_key=explicit if demo else None
    try:
        if candidate:
            diagnosis = await run_in_threadpool(
                leaf_candidate.predict, image_meta["storage_path"], plant_type.strip(),
                settings.leaf_candidate_archive,
            )
            disclaimer = leaf_candidate.DISCLAIMER
        elif demo:
            catalog=_load_demo_catalog()
            diagnosis=dict(catalog["scenarios"][resolved_key])
            diagnosis["analysis_method"]="Reference example only"
            diagnosis["model_version"]="demo-engine-v1.0"
            disclaimer=catalog["disclaimer"]
        elif engine == "hybrid5e":
            diagnosis = await run_in_threadpool(hybrid5e.predict, image_meta["storage_path"], plant_type)
            disclaimer = hybrid5e.NOTICE
        elif engine == "b0":
            diagnosis = await run_in_threadpool(ag_b0_3d1f8d.predict, image_meta["storage_path"], plant_type)
            plant_type = diagnosis.pop("plant")
            disclaimer = ag_b0_3d1f8d.NOTICE
        else:
            if not leaf_pilot.MODEL.is_file():
                raise HTTPException(503,"Test model missing. Install leaf-pilot.json first.")
            diagnosis=await run_in_threadpool(leaf_pilot.predict,image_meta["storage_path"],(plant_type or "").strip(),(affected_part or "").strip())
            disclaimer="Experimental model. Only three classes for tomato or potato leaves. A score is not a diagnosis. Confirm with a local specialist."
    except HTTPException:
        delete_private_image(image_meta["storage_key"])
        raise
    except Exception as exc:
        delete_private_image(image_meta["storage_key"])
        if candidate:
            raise HTTPException(503, "Candidate unavailable. Check archive and PyTorch runtime. No report saved.") from exc
        raise HTTPException(503,"Could not read the test model or image. No report saved.") from exc

    clean_part = affected_part.strip() if affected_part and affected_part.strip() else None
    clean_plant = plant_type.strip() if plant_type and plant_type.strip() else None
    clean_symptoms = symptom_description.strip() if symptom_description and symptom_description.strip() else None

    scan = CropDoctorScan(
        user_id=current_user.id,
        image_storage_key=image_meta["storage_key"],
        original_filename=image_meta["original_filename"],
        mime_type=image_meta["mime_type"],
        file_size_bytes=image_meta["file_size_bytes"],
        image_width=image_meta["image_width"],
        image_height=image_meta["image_height"],
        plant_type=clean_plant,
        affected_part=clean_part,
        symptom_description=clean_symptoms,
        analysis_mode=mode,
        demo_scenario=resolved_key,
        status="completed",
    )
    db.add(scan)
    db.flush()

    report = CropDoctorReport(
        scan_id=scan.id,
        user_id=current_user.id,
        plant_type=clean_plant,
        affected_part=clean_part,
        condition_code=diagnosis["condition_code"],
        condition_name=diagnosis["condition_name"],
        condition_category=diagnosis["condition_category"],
        alternative_conditions=diagnosis.get("alternative_conditions", []),
        confidence_score=diagnosis.get("illustrative_score"),
        is_illustrative_score=demo,
        severity=diagnosis.get("severity"),
        visible_symptoms=diagnosis.get("visible_symptoms", ["Individual symptoms were not verified."]),
        possible_causes=diagnosis.get("possible_causes", ["A photo alone cannot establish the cause."]),
        recommended_next_steps=diagnosis.get("recommended_next_steps", []),
        preventive_guidance=diagnosis.get("preventive_guidance", []),
        analysis_mode=mode,
        analysis_method=diagnosis["analysis_method"],
        model_version=diagnosis.get("model_version"),
        data_source=diagnosis["data_source"],
        disclaimer=disclaimer,
        is_saved=False,
    )
    db.add(report)
    record_audit_log(
        db,
        action="crop_doctor.analyze",
        user_id=current_user.id,
        entity_type="crop_doctor_report",
        entity_id=str(report.id),
        details={"condition_code": report.condition_code, "mode": mode},
    )
    db.commit()
    db.refresh(report)
    report.scan = scan
    return _serialize_report(report)


@router.post("/reports", response_model=CropDoctorReportResponse)
def save_crop_doctor_report(
    payload: SaveReportRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = db.scalar(
        select(CropDoctorReport)
        .options(selectinload(CropDoctorReport.scan))
        .where(
            CropDoctorReport.id == payload.report_id,
            CropDoctorReport.user_id == current_user.id,
        )
    )
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")

    was_saved = report.is_saved
    report.is_saved = True
    if payload.user_notes is not None:
        report.user_notes = payload.user_notes.strip() or None

    if not was_saved:
        create_notification(
            db,
            user_id=current_user.id,
            notification_type="crop_doctor_report_saved",
            title="Crop Doctor Report Saved",
            message=f"Saved plant health report ({report.condition_name}) to your scan history.",
            related_entity_type="crop_doctor_report",
            related_entity_id=str(report.id),
        )
    db.commit()
    db.refresh(report)
    return _serialize_report(report)


@router.get("/history", response_model=list[CropDoctorReportResponse])
def list_scan_history(
    saved_only: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(CropDoctorReport)
        .options(selectinload(CropDoctorReport.scan))
        .where(CropDoctorReport.user_id == current_user.id)
        .order_by(CropDoctorReport.created_at.desc())
        .limit(100)
    )
    if saved_only:
        stmt = stmt.where(CropDoctorReport.is_saved.is_(True))
    reports = db.scalars(stmt).all()
    return [_serialize_report(r) for r in reports]


@router.get("/reports/{report_id}", response_model=CropDoctorReportResponse)
def get_crop_doctor_report(
    report_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = db.scalar(
        select(CropDoctorReport)
        .options(selectinload(CropDoctorReport.scan))
        .where(
            CropDoctorReport.id == report_id,
            CropDoctorReport.user_id == current_user.id,
        )
    )
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
    return _serialize_report(report)


@router.delete("/reports/{report_id}")
def delete_crop_doctor_report(
    report_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = db.scalar(
        select(CropDoctorReport)
        .options(selectinload(CropDoctorReport.scan))
        .where(
            CropDoctorReport.id == report_id,
            CropDoctorReport.user_id == current_user.id,
        )
    )
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")

    scan = report.scan
    storage_key = scan.image_storage_key if scan else None
    db.delete(report)
    if scan is not None:
        db.delete(scan)
    record_audit_log(
        db,
        action="crop_doctor.delete_report",
        user_id=current_user.id,
        entity_type="crop_doctor_report",
        entity_id=str(report_id),
    )
    db.commit()

    if storage_key:
        delete_private_image(storage_key)

    return {"message": "Plant health report deleted successfully."}


@router.get("/scans/{scan_id}/image")
def get_private_scan_image(
    scan_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Serve private uploaded plant image ONLY to the authenticated owner."""
    scan = db.scalar(
        select(CropDoctorScan).where(
            CropDoctorScan.id == scan_id,
            CropDoctorScan.user_id == current_user.id,
        )
    )
    if scan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan image not found.")

    file_path = resolve_private_image_path(scan.image_storage_key)
    if not file_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stored image file missing.")

    return FileResponse(path=str(file_path), media_type=scan.mime_type)


@router.get("/diseases", response_model=list[PlantDiseaseResponse])
def list_plant_diseases(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(PlantDisease).order_by(PlantDisease.name)).all()
    return [
        PlantDiseaseResponse(
            id=d.id,
            code=d.code,
            name=d.name,
            pathogen_type=d.pathogen_type,
            scientific_name=d.scientific_name,
            short_description=d.short_description,
            affected_crops=d.affected_crops or [],
            affected_parts=d.affected_parts or [],
            symptoms=d.symptoms or [],
            causes=d.causes or [],
            recommended_next_steps=d.recommended_next_steps or [],
            preventive_guidance=d.preventive_guidance or [],
            image_key=d.image_key,
            reference_source=d.reference_source,
        )
        for d in rows
    ]


@router.get("/deficiencies", response_model=list[NutrientDeficiencyResponse])
def list_nutrient_deficiencies(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(NutrientDeficiency).order_by(NutrientDeficiency.name)).all()
    return [
        NutrientDeficiencyResponse(
            id=n.id,
            code=n.code,
            nutrient_symbol=n.nutrient_symbol,
            name=n.name,
            mobility_class=n.mobility_class,
            short_description=n.short_description,
            primary_leaf_zone=n.primary_leaf_zone,
            symptoms=n.symptoms or [],
            causes=n.causes or [],
            recommended_next_steps=n.recommended_next_steps or [],
            preventive_guidance=n.preventive_guidance or [],
            image_key=n.image_key,
            reference_source=n.reference_source,
        )
        for n in rows
    ]
