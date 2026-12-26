import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.gis.crop_suitability import evaluate_crop_suitability
from app.models.gis import FieldAnalysis
from app.models.scenario import Scenario
from app.schemas.analytics import CropConditions
from app.services.analytics_service import get_analysis_run
from app.services.scenarios import compare

router = APIRouter(prefix="/scenarios", tags=["What-if scenarios"])

def simulate(db, user, analysis_id, plan):
    run = get_analysis_run(db, user, analysis_id)
    if run.status not in ("completed", "partial") or not run.crop_conditions:
        raise HTTPException(409, "Run Crop Conditions first and wait for results.")
    return compare(run, plan, lambda land, env, c: evaluate_crop_suitability(db, land, env, c))

@router.post("/{analysis_id}/preview")
def preview(analysis_id: uuid.UUID, plan: CropConditions, db: Session = Depends(get_db), user=Depends(get_current_user)):
    return simulate(db, user, analysis_id, plan)

@router.post("/{analysis_id}/save")
def save(analysis_id: uuid.UUID, plan: CropConditions, db: Session = Depends(get_db), user=Depends(get_current_user)):
    # Never trust client scores or accept a user ID from the client.
    report = simulate(db, user, analysis_id, plan)
    if report["baseline"] == report["proposed"]:
        raise HTTPException(422, "Change a condition before saving.")
    stmt = insert(Scenario).values(analysis_id=analysis_id, conditions=report["proposed"], report=report)
    new_id = db.scalar(stmt.on_conflict_do_nothing(constraint="uq_scenario_plan").returning(Scenario.id))
    row = db.scalar(select(Scenario).where(Scenario.analysis_id == analysis_id, Scenario.conditions == report["proposed"]))
    result = dict(id=row.id, created_at=row.created_at, existing=new_id is None, report=row.report)
    db.commit()
    return result

def owned(user):
    return select(Scenario).join(FieldAnalysis, FieldAnalysis.id == Scenario.analysis_id).where(FieldAnalysis.user_id == user.id)

@router.get("")
def history(offset: int = Query(0, ge=0), db: Session = Depends(get_db), user=Depends(get_current_user)):
    rows = db.scalars(owned(user).order_by(Scenario.created_at.desc(), Scenario.id.desc()).offset(offset).limit(21)).all()
    return dict(more=len(rows)>20, items=[dict(id=r.id, created_at=r.created_at,
        analysis_id=r.analysis_id, proposed=r.conditions, demo=r.report["demo"],
        top=next((x["name"] for x in r.report["rows"] if x["after"] is not None), None)) for r in rows[:20]])

@router.get("/{scenario_id}")
def detail(scenario_id: uuid.UUID, db: Session = Depends(get_db), user=Depends(get_current_user)):
    row = db.scalar(owned(user).where(Scenario.id == scenario_id))
    if not row:
        raise HTTPException(404, "Saved scenario not found.")
    return dict(id=row.id, created_at=row.created_at, report=row.report)
