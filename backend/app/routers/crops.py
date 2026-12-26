from app.dependencies.permissions import require
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.auth import User
from app.models.crops import Crop, CropSeason
from app.models.gis import Parcel
from app.schemas.operations import (
    CropRequirementResponse,
    CropResponse,
    CropSeasonCreateRequest,
    CropSeasonResponse,
    CropSeasonUpdateRequest,
)
from app.services.notification_service import create_notification

router = APIRouter(tags=["Crops & Seasons"])


@router.get("/crops", response_model=list[CropResponse])
def list_crops(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    crops = db.scalars(select(Crop).options(selectinload(Crop.requirements)).order_by(Crop.name_en)).all()
    results = []
    for c in crops:
        req_resp = None
        if c.requirements:
            r = c.requirements[0]
            req_resp = CropRequirementResponse(
                temp_min_c=r.temp_min_c,
                temp_opt_min_c=r.temp_opt_min_c,
                temp_opt_max_c=r.temp_opt_max_c,
                temp_max_c=r.temp_max_c,
                ph_min=r.ph_min,
                ph_opt_min=r.ph_opt_min,
                ph_opt_max=r.ph_opt_max,
                ph_max=r.ph_max,
                suitable_soil_textures=r.suitable_soil_textures or [],
                rainfall_min_mm=r.rainfall_min_mm,
                rainfall_max_mm=r.rainfall_max_mm,
                water_requirement=r.water_requirement,
                drainage_requirement=r.drainage_requirement,
                max_slope_deg=r.max_slope_deg,
                growing_season=r.growing_season,
                regional_applicability=r.regional_applicability,
                reference_source=r.reference_source,
                rule_version=r.rule_version,
            )
        results.append(
            CropResponse(
                id=c.id,
                code=c.code,
                name_en=c.name_en,
                name_ur=c.name_ur,
                category=c.category,
                growing_season=c.growing_season,
                description=c.description,
                requirement=req_resp,
            )
        )
    return results


def _serialize_season(s: CropSeason) -> CropSeasonResponse:
    return CropSeasonResponse(
        id=s.id,
        parcel_id=s.parcel_id,
        parcel_name=s.parcel.name if s.parcel else None,
        crop_id=s.crop_id,
        crop_name=s.crop_name,
        season_name=s.season_name,
        sowing_date=s.sowing_date,
        expected_harvest_date=s.expected_harvest_date,
        status=s.status,
        notes=s.notes,
        created_at=s.created_at,
    )


@router.post("/crop-seasons", response_model=CropSeasonResponse, status_code=status.HTTP_201_CREATED)
def create_crop_season(
    payload: CropSeasonCreateRequest,
    current_user: User = require("farm"),
    db: Session = Depends(get_db),
):
    parcel = db.scalar(select(Parcel).where(Parcel.id == payload.parcel_id, Parcel.owner_id == current_user.id))
    if parcel is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected field not found.")

    if payload.expected_harvest_date and payload.expected_harvest_date < payload.sowing_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Expected harvest date cannot be earlier than sowing date.",
        )

    season = CropSeason(
        user_id=current_user.id,
        parcel_id=parcel.id,
        crop_id=payload.crop_id,
        crop_name=payload.crop_name.strip(),
        season_name=payload.season_name.strip(),
        sowing_date=payload.sowing_date,
        expected_harvest_date=payload.expected_harvest_date,
        status=payload.status,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(season)
    if payload.status == "active":
        parcel.current_crop = season.crop_name

    create_notification(
        db,
        user_id=current_user.id,
        notification_type="season_created",
        title="Crop Season Added",
        message=f"Added {season.crop_name} ({season.season_name}) for field '{parcel.name}'.",
        related_entity_type="crop_season",
        related_entity_id=str(season.id),
    )
    db.commit()
    db.refresh(season)
    season.parcel = parcel
    return _serialize_season(season)


@router.get("/crop-seasons", response_model=list[CropSeasonResponse])
def list_crop_seasons(
    parcel_id: uuid.UUID | None = Query(default=None),
    season_status: str | None = Query(default=None, alias="status"),
    current_user: User = require("farm"),
    db: Session = Depends(get_db),
):
    stmt = (
        select(CropSeason)
        .options(selectinload(CropSeason.parcel))
        .where(CropSeason.user_id == current_user.id)
        .order_by(CropSeason.sowing_date.desc())
    )
    if parcel_id:
        stmt = stmt.where(CropSeason.parcel_id == parcel_id)
    if season_status:
        stmt = stmt.where(CropSeason.status == season_status)

    seasons = db.scalars(stmt).all()
    return [_serialize_season(s) for s in seasons]


@router.patch("/crop-seasons/{season_id}", response_model=CropSeasonResponse)
def update_crop_season(
    season_id: uuid.UUID,
    payload: CropSeasonUpdateRequest,
    current_user: User = require("farm"),
    db: Session = Depends(get_db),
):
    season = db.scalar(
        select(CropSeason)
        .options(selectinload(CropSeason.parcel))
        .where(CropSeason.id == season_id, CropSeason.user_id == current_user.id)
    )
    if season is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Crop season not found.")

    updates = payload.model_dump(exclude_unset=True)
    new_sowing = updates.get("sowing_date", season.sowing_date)
    new_harvest = updates.get("expected_harvest_date", season.expected_harvest_date)
    if new_harvest and new_harvest < new_sowing:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Expected harvest date cannot be earlier than sowing date.",
        )

    for k, v in updates.items():
        setattr(season, k, v)

    db.commit()
    db.refresh(season)
    return _serialize_season(season)
