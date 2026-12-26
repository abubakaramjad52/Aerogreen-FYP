from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.dependencies.permissions import require
from app.models.auth import Role, User, UserRole
from app.models.crops import Crop
from app.models.gis import Parcel

router = APIRouter(prefix="/admin", tags=["Administration"], dependencies=[require("admin")])

@router.get("/summary")
def summary(db: Session = Depends(get_db)):
    rows = db.execute(select(Role.name, func.count(UserRole.id))
                      .outerjoin(UserRole, UserRole.role_id == Role.id).group_by(Role.name))
    return {"users": db.scalar(select(func.count(User.id))),
            "fields": db.scalar(select(func.count(Parcel.id))),
            "crops": db.scalar(select(func.count(Crop.id))),
            "by_role": dict(rows.all())}
