import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.auth import User
from app.schemas.analytics import AnalysisRunResponse
from app.schemas.fields import (
    BoundaryVersionCreateRequest,
    FieldCreateRequest,
    FieldResponse,
    FieldUpdateRequest,
    ParcelVersionResponse,
)
from app.services import analytics_service, field_service

router = APIRouter(prefix="/fields", tags=["Fields & Parcels"])


@router.post("", response_model=FieldResponse, status_code=status.HTTP_201_CREATED)
def create_field(
    payload: FieldCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return field_service.create_field(db, current_user, payload)


@router.get("", response_model=list[FieldResponse])
def list_fields(
    search: str | None = Query(default=None),
    sort_by: str = Query(default="created_at", pattern="^(name|area|created_at)$"),
    sort_order: str = Query(default="desc", pattern="^(asc|desc)$"),
    include_archived: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return field_service.list_fields(
        db,
        current_user,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        include_archived=include_archived,
    )


@router.get("/{field_id}", response_model=FieldResponse)
def get_field(
    field_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return field_service.get_field(db, current_user, field_id)


@router.patch("/{field_id}", response_model=FieldResponse)
def update_field(
    field_id: uuid.UUID,
    payload: FieldUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return field_service.update_field(db, current_user, field_id, payload)


@router.delete("/{field_id}")
def delete_field(
    field_id: uuid.UUID,
    hard_delete: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return field_service.archive_or_delete_field(db, current_user, field_id, hard_delete=hard_delete)


@router.post("/{field_id}/boundaries", response_model=ParcelVersionResponse, status_code=status.HTTP_201_CREATED)
def add_boundary_version(
    field_id: uuid.UUID,
    payload: BoundaryVersionCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return field_service.add_boundary_version(db, current_user, field_id, payload)


@router.get("/{field_id}/boundaries", response_model=list[ParcelVersionResponse])
def list_boundary_versions(
    field_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return field_service.list_boundary_versions(db, current_user, field_id)


@router.get("/{field_id}/analyses", response_model=list[AnalysisRunResponse])
def list_field_analyses(
    field_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return analytics_service.list_field_analyses(db, current_user, field_id)
