import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, Response, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.auth import User
from app.schemas.analytics import AnalysisRunCreateRequest, AnalysisRunResponse
from app.services import analytics_service

router = APIRouter(prefix="/analytics", tags=["Land & Crop Analytics"])


@router.post("/runs", response_model=AnalysisRunResponse, status_code=status.HTTP_202_ACCEPTED)
async def create_analysis_run(
    payload: AnalysisRunCreateRequest,
    background_tasks: BackgroundTasks,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Validate geometry and compute immediate PostGIS metrics.
    By default, returns HTTP 202 Accepted and dispatches external land-cover,
    soil, elevation, and crop-suitability analysis to a background worker.
    """
    run = analytics_service.create_analysis_job(db, current_user, payload)

    if payload.run_synchronously:
        await analytics_service.execute_analysis_job(
            run.id,
            allow_demo_fallback=payload.allow_demo_fallback,
        )
        db.expire_all()
        response.status_code = status.HTTP_200_OK
        return analytics_service.get_analysis_run(db, current_user, run.id)

    background_tasks.add_task(
        analytics_service.execute_analysis_job,
        run.id,
        payload.allow_demo_fallback,
    )
    return analytics_service.serialize_analysis(run)


@router.get("/runs/{run_id}", response_model=AnalysisRunResponse)
def get_analysis_run(
    run_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return analytics_service.get_analysis_run(db, current_user, run_id)
