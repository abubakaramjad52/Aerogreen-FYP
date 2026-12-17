from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.auth import User
from app.models.gis import Parcel
from app.models.operations import Task
from app.schemas.operations import TaskCreateRequest, TaskResponse, TaskUpdateRequest
from app.services.notification_service import create_notification

router = APIRouter(prefix="/tasks", tags=["Tasks"])


def _serialize_task(t: Task) -> TaskResponse:
    return TaskResponse(
        id=t.id,
        parcel_id=t.parcel_id,
        parcel_name=t.parcel.name if t.parcel else None,
        title=t.title,
        description=t.description,
        category=t.category,
        due_date=t.due_date,
        priority=t.priority,
        status=t.status,
        completed_at=t.completed_at,
        created_at=t.created_at,
        updated_at=t.updated_at,
    )


@router.post("", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    parcel = None
    if payload.parcel_id:
        parcel = db.scalar(select(Parcel).where(Parcel.id == payload.parcel_id, Parcel.owner_id == current_user.id))
        if parcel is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Associated field not found.")

    task = Task(
        user_id=current_user.id,
        parcel_id=payload.parcel_id,
        title=payload.title.strip(),
        description=payload.description.strip() if payload.description else None,
        category=payload.category,
        due_date=payload.due_date,
        priority=payload.priority,
        status="pending",
    )
    db.add(task)
    db.flush()

    create_notification(
        db,
        user_id=current_user.id,
        notification_type="task_created",
        title="Task Scheduled",
        message=f"Created task '{task.title}'" + (f" for field '{parcel.name}'." if parcel else "."),
        related_entity_type="task",
        related_entity_id=str(task.id),
    )
    db.commit()
    db.refresh(task)
    task.parcel = parcel
    return _serialize_task(task)


@router.get("", response_model=list[TaskResponse])
def list_tasks(
    task_status: str | None = Query(default=None, alias="status", pattern="^(pending|in_progress|completed)$"),
    parcel_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Task)
        .options(selectinload(Task.parcel))
        .where(Task.user_id == current_user.id)
        .order_by(Task.due_date.asc().nullslast(), Task.created_at.desc())
    )
    if task_status:
        stmt = stmt.where(Task.status == task_status)
    if parcel_id:
        stmt = stmt.where(Task.parcel_id == parcel_id)

    tasks = db.scalars(stmt).all()
    return [_serialize_task(t) for t in tasks]


@router.get("/{task_id}", response_model=TaskResponse)
def get_task(
    task_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = db.scalar(
        select(Task)
        .options(selectinload(Task.parcel))
        .where(Task.id == task_id, Task.user_id == current_user.id)
    )
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return _serialize_task(task)


@router.patch("/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: uuid.UUID,
    payload: TaskUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = db.scalar(
        select(Task)
        .options(selectinload(Task.parcel))
        .where(Task.id == task_id, Task.user_id == current_user.id)
    )
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "parcel_id" in updates and updates["parcel_id"] is not None:
        parcel = db.scalar(select(Parcel).where(Parcel.id == updates["parcel_id"], Parcel.owner_id == current_user.id))
        if parcel is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Associated field not found.")

    old_status = task.status
    for k, v in updates.items():
        setattr(task, k, v)

    if "status" in updates:
        if updates["status"] == "completed":
            task.completed_at = datetime.now(timezone.utc)
        else:
            task.completed_at = None
        if updates["status"] != old_status:
            create_notification(
                db,
                user_id=current_user.id,
                notification_type="task_status_updated",
                title="Task Updated",
                message=f"Task '{task.title}' moved to {updates['status'].replace('_', ' ')}.",
                related_entity_type="task",
                related_entity_id=str(task.id),
            )

    db.commit()
    refreshed = db.scalar(
        select(Task)
        .options(selectinload(Task.parcel))
        .where(Task.id == task_id, Task.user_id == current_user.id)
    )
    assert refreshed is not None
    return _serialize_task(refreshed)


@router.delete("/{task_id}")
def delete_task(
    task_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = db.scalar(select(Task).where(Task.id == task_id, Task.user_id == current_user.id))
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    db.delete(task)
    db.commit()
    return {"message": "Task deleted successfully."}
