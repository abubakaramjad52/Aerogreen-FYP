import json
import uuid

from fastapi import HTTPException, status
from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.gis.geometry import PolygonValidationError, compute_polygon_metrics, wkb_to_geojson_polygon
from app.models.auth import User
from app.models.gis import Farm, FieldAnalysis, Parcel, ParcelVersion
from app.schemas.fields import (
    BoundaryVersionCreateRequest,
    FieldCreateRequest,
    FieldResponse,
    FieldUpdateRequest,
    ParcelVersionResponse,
)
from app.services.notification_service import create_notification, record_audit_log


def serialize_version(v: ParcelVersion) -> ParcelVersionResponse:
    return ParcelVersionResponse(
        id=v.id,
        version_number=v.version_number,
        is_current=v.is_current,
        geometry=wkb_to_geojson_polygon(v.geom),
        area_sqm=v.area_sqm,
        area_hectares=v.area_hectares,
        area_acres=v.area_acres,
        area_kanals=v.area_kanals,
        area_marlas=v.area_marlas,
        perimeter_m=v.perimeter_m,
        vertex_count=v.vertex_count,
        centroid_lat=v.centroid_lat,
        centroid_lng=v.centroid_lng,
        bbox=v.bbox_json,
        segment_lengths_m=v.segment_lengths_m,
        change_note=v.change_note,
        created_at=v.created_at,
    )


def serialize_field(parcel: Parcel, latest_analysis: FieldAnalysis | None = None) -> FieldResponse:
    latest_ver = next((v for v in (parcel.versions or []) if v.is_current), None)
    if latest_ver is None and parcel.versions:
        latest_ver = parcel.versions[0]

    land_summary = None
    last_analysis_at = None
    if latest_analysis is not None:
        last_analysis_at = latest_analysis.completed_at or latest_analysis.created_at
        if latest_analysis.constructed_area_detected:
            pct = latest_analysis.built_up_percentage or 0.0
            land_summary = f"Built-up detected ({pct:.0f}%)"
        elif latest_analysis.land_cover_results:
            top = max(latest_analysis.land_cover_results, key=lambda r: r.percentage)
            land_summary = f"{top.category.replace('_', ' ').title()} ({top.percentage:.0f}%)"
        else:
            land_summary = latest_analysis.status.title()

    return FieldResponse(
        id=parcel.id,
        name=parcel.name,
        farm_name=parcel.farm_name,
        description=parcel.description,
        province=parcel.province,
        district=parcel.district,
        current_crop=parcel.current_crop,
        irrigation_method=parcel.irrigation_method,
        land_management_type=parcel.land_management_type,
        status=parcel.status,
        analysis_status=parcel.analysis_status,
        current_version_number=parcel.current_version_number,
        latest_boundary=serialize_version(latest_ver) if latest_ver else None,
        last_analysis_at=last_analysis_at,
        land_summary=land_summary,
        created_at=parcel.created_at,
        updated_at=parcel.updated_at,
    )


def _get_owned_parcel(db: Session, user_id: uuid.UUID, field_id: uuid.UUID) -> Parcel:
    parcel = db.scalar(
        select(Parcel)
        .options(selectinload(Parcel.versions))
        .where(Parcel.id == field_id, Parcel.owner_id == user_id)
    )
    if parcel is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Field not found.")
    return parcel


def create_field(db: Session, user: User, payload: FieldCreateRequest) -> FieldResponse:
    try:
        metrics = compute_polygon_metrics(payload.geometry, db=db)
    except PolygonValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"message": str(exc), "issues": exc.issues},
        )

    farm_id = None
    if payload.farm_name and payload.farm_name.strip():
        existing_farm = db.scalar(
            select(Farm).where(
                Farm.owner_id == user.id,
                func.lower(Farm.name) == payload.farm_name.strip().lower(),
            )
        )
        if existing_farm is None:
            existing_farm = Farm(
                owner_id=user.id,
                name=payload.farm_name.strip(),
                province=payload.province,
                district=payload.district,
            )
            db.add(existing_farm)
            db.flush()
        farm_id = existing_farm.id

    linked_analysis = None
    analysis_status = "pending"
    if payload.analysis_id:
        linked_analysis = db.scalar(
            select(FieldAnalysis)
            .options(selectinload(FieldAnalysis.land_cover_results))
            .where(FieldAnalysis.id == payload.analysis_id, FieldAnalysis.user_id == user.id)
        )
        if linked_analysis:
            analysis_status = linked_analysis.status if linked_analysis.status != "queued" else "pending"

    parcel = Parcel(
        owner_id=user.id,
        farm_id=farm_id,
        name=payload.name.strip(),
        farm_name=payload.farm_name.strip() if payload.farm_name else None,
        description=payload.description.strip() if payload.description else None,
        province=payload.province or (user.farmer_profile.province if user.farmer_profile else None),
        district=payload.district or (user.farmer_profile.district if user.farmer_profile else None),
        current_crop=payload.current_crop.strip() if payload.current_crop else None,
        irrigation_method=payload.irrigation_method,
        land_management_type=payload.land_management_type,
        status="active",
        analysis_status=analysis_status,
        current_version_number=1,
    )
    db.add(parcel)
    db.flush()

    geojson_str = json.dumps(metrics["geojson"])
    version = ParcelVersion(
        parcel_id=parcel.id,
        version_number=1,
        is_current=True,
        created_by=user.id,
        geom=func.ST_SetSRID(func.ST_GeomFromGeoJSON(geojson_str), 4326),
        area_sqm=metrics["area_sqm"],
        area_hectares=metrics["area_hectares"],
        area_acres=metrics["area_acres"],
        area_kanals=metrics["area_kanals"],
        area_marlas=metrics["area_marlas"],
        perimeter_m=metrics["perimeter_m"],
        vertex_count=metrics["vertex_count"],
        centroid_lat=metrics["centroid"]["latitude"],
        centroid_lng=metrics["centroid"]["longitude"],
        bbox_json=metrics["bounding_box"],
        segment_lengths_m=metrics["segment_lengths_m"],
        change_note="Initial mapped boundary",
    )
    db.add(version)
    db.flush()

    if linked_analysis is not None:
        linked_analysis.parcel_id = parcel.id
        linked_analysis.parcel_version_id = version.id

    create_notification(
        db,
        user_id=user.id,
        notification_type="field_saved",
        title="Field Saved",
        message=f"'{parcel.name}' ({metrics['area_acres']:.2f} acres) was saved to your farm records.",
        related_entity_type="parcel",
        related_entity_id=str(parcel.id),
    )
    record_audit_log(
        db,
        action="field.create",
        user_id=user.id,
        entity_type="parcel",
        entity_id=str(parcel.id),
        details={"area_sqm": metrics["area_sqm"], "version": 1},
    )
    db.commit()

    refreshed = _get_owned_parcel(db, user.id, parcel.id)
    return serialize_field(refreshed, linked_analysis)


def list_fields(
    db: Session,
    user: User,
    search: str | None = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
    include_archived: bool = False,
) -> list[FieldResponse]:
    stmt = (
        select(Parcel)
        .options(selectinload(Parcel.versions))
        .where(Parcel.owner_id == user.id)
    )
    if not include_archived:
        stmt = stmt.where(Parcel.status == "active")

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Parcel.name.ilike(pattern),
                Parcel.farm_name.ilike(pattern),
                Parcel.current_crop.ilike(pattern),
                Parcel.district.ilike(pattern),
            )
        )

    order_fn = asc if sort_order == "asc" else desc
    if sort_by == "name":
        stmt = stmt.order_by(order_fn(Parcel.name))
    else:
        stmt = stmt.order_by(order_fn(Parcel.created_at))

    parcels = db.scalars(stmt).all()

    # Load most recent analysis per parcel for card summaries.
    parcel_ids = [p.id for p in parcels]
    latest_by_parcel: dict[uuid.UUID, FieldAnalysis] = {}
    if parcel_ids:
        analyses = db.scalars(
            select(FieldAnalysis)
            .options(selectinload(FieldAnalysis.land_cover_results))
            .where(FieldAnalysis.parcel_id.in_(parcel_ids))
            .order_by(FieldAnalysis.created_at.desc())
        ).all()
        for a in analyses:
            if a.parcel_id and a.parcel_id not in latest_by_parcel:
                latest_by_parcel[a.parcel_id] = a

    items = [serialize_field(p, latest_by_parcel.get(p.id)) for p in parcels]
    if sort_by == "area":
        items.sort(
            key=lambda f: f.latest_boundary.area_sqm if f.latest_boundary else 0.0,
            reverse=(sort_order != "asc"),
        )
    return items


def get_field(db: Session, user: User, field_id: uuid.UUID) -> FieldResponse:
    parcel = _get_owned_parcel(db, user.id, field_id)
    latest_analysis = db.scalar(
        select(FieldAnalysis)
        .options(selectinload(FieldAnalysis.land_cover_results))
        .where(FieldAnalysis.parcel_id == parcel.id)
        .order_by(FieldAnalysis.created_at.desc())
    )
    return serialize_field(parcel, latest_analysis)


def update_field(db: Session, user: User, field_id: uuid.UUID, payload: FieldUpdateRequest) -> FieldResponse:
    parcel = _get_owned_parcel(db, user.id, field_id)
    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        setattr(parcel, key, value)

    record_audit_log(
        db,
        action="field.update",
        user_id=user.id,
        entity_type="parcel",
        entity_id=str(parcel.id),
        details={"updated_fields": list(updates.keys())},
    )
    db.commit()
    return get_field(db, user, field_id)


def archive_or_delete_field(db: Session, user: User, field_id: uuid.UUID, hard_delete: bool = False) -> dict:
    parcel = _get_owned_parcel(db, user.id, field_id)
    if hard_delete:
        db.delete(parcel)
        action = "field.delete"
        msg = "Field permanently deleted."
    else:
        parcel.status = "archived"
        action = "field.archive"
        msg = "Field archived successfully."

    record_audit_log(
        db,
        action=action,
        user_id=user.id,
        entity_type="parcel",
        entity_id=str(field_id),
    )
    db.commit()
    return {"message": msg}


def add_boundary_version(
    db: Session,
    user: User,
    field_id: uuid.UUID,
    payload: BoundaryVersionCreateRequest,
) -> ParcelVersionResponse:
    """
    Create a new boundary version without overwriting historical parcel geometry.
    Previous versions remain intact and linked to their historical field_analyses.
    """
    parcel = _get_owned_parcel(db, user.id, field_id)
    try:
        metrics = compute_polygon_metrics(payload.geometry, db=db)
    except PolygonValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"message": str(exc), "issues": exc.issues},
        )

    for existing in parcel.versions:
        existing.is_current = False

    next_num = parcel.current_version_number + 1
    parcel.current_version_number = next_num
    parcel.analysis_status = "pending"

    geojson_str = json.dumps(metrics["geojson"])
    new_ver = ParcelVersion(
        parcel_id=parcel.id,
        version_number=next_num,
        is_current=True,
        created_by=user.id,
        geom=func.ST_SetSRID(func.ST_GeomFromGeoJSON(geojson_str), 4326),
        area_sqm=metrics["area_sqm"],
        area_hectares=metrics["area_hectares"],
        area_acres=metrics["area_acres"],
        area_kanals=metrics["area_kanals"],
        area_marlas=metrics["area_marlas"],
        perimeter_m=metrics["perimeter_m"],
        vertex_count=metrics["vertex_count"],
        centroid_lat=metrics["centroid"]["latitude"],
        centroid_lng=metrics["centroid"]["longitude"],
        bbox_json=metrics["bounding_box"],
        segment_lengths_m=metrics["segment_lengths_m"],
        change_note=payload.change_note or f"Boundary updated (v{next_num})",
    )
    db.add(new_ver)
    record_audit_log(
        db,
        action="field.boundary_version_created",
        user_id=user.id,
        entity_type="parcel",
        entity_id=str(parcel.id),
        details={"version_number": next_num, "area_sqm": metrics["area_sqm"]},
    )
    db.commit()
    db.refresh(new_ver)
    return serialize_version(new_ver)


def list_boundary_versions(db: Session, user: User, field_id: uuid.UUID) -> list[ParcelVersionResponse]:
    parcel = _get_owned_parcel(db, user.id, field_id)
    return [serialize_version(v) for v in parcel.versions]
