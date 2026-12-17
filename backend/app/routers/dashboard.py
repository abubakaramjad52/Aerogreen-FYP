from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.gis.providers.weather_provider import fetch_current_weather
from app.models.auth import User
from app.models.crops import CropSeason
from app.models.gis import FieldAnalysis, Parcel, ParcelVersion
from app.models.operations import Notification, Task
from app.services.field_service import serialize_field

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

# Fallback district centroids used ONLY for regional weather lookup when user has no GPS or saved parcel yet.
DISTRICT_WEATHER_COORDS: dict[str, tuple[float, float]] = {
    "faisalabad": (31.4180, 73.0791),
    "lahore": (31.5204, 74.3587),
    "multan": (30.1575, 71.5249),
    "islamabad": (33.6844, 73.0479),
    "rawalpindi": (33.5651, 73.0169),
    "karachi": (24.8607, 67.0011),
    "peshawar": (34.0151, 71.5249),
    "quetta": (30.1798, 66.9750),
    "sahiwal": (30.6682, 73.1114),
    "okara": (30.8138, 73.4534),
    "bahawalpur": (29.3956, 71.6836),
    "gujranwala": (32.1877, 74.1945),
    "sialkot": (32.4945, 74.5229),
    "hyderabad": (25.3960, 68.3578),
    "sukkur": (27.7052, 68.8574),
}


@router.get("/summary")
async def get_dashboard_summary(
    lat: float | None = Query(default=None, ge=-90, le=90),
    lng: float | None = Query(default=None, ge=-180, le=180),
    include_weather: bool = Query(default=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    active_parcels = db.scalars(
        select(Parcel)
        .options(selectinload(Parcel.versions))
        .where(Parcel.owner_id == current_user.id, Parcel.status == "active")
        .order_by(Parcel.created_at.desc())
    ).all()

    total_fields = len(active_parcels)
    total_area_sqm = 0.0
    total_area_acres = 0.0
    total_area_hectares = 0.0
    first_centroid: tuple[float, float] | None = None

    for p in active_parcels:
        curr_ver = next((v for v in p.versions if v.is_current), p.versions[0] if p.versions else None)
        if curr_ver:
            total_area_sqm += curr_ver.area_sqm
            total_area_acres += curr_ver.area_acres
            total_area_hectares += curr_ver.area_hectares
            if first_centroid is None:
                first_centroid = (curr_ver.centroid_lat, curr_ver.centroid_lng)

    active_seasons_count = db.scalar(
        select(func.count(CropSeason.id)).where(
            CropSeason.user_id == current_user.id,
            CropSeason.status == "active",
        )
    ) or 0

    pending_tasks_count = db.scalar(
        select(func.count(Task.id)).where(
            Task.user_id == current_user.id,
            Task.status.in_(["pending", "in_progress"]),
        )
    ) or 0

    unread_notifications_count = db.scalar(
        select(func.count(Notification.id)).where(
            Notification.user_id == current_user.id,
            Notification.is_read.is_(False),
        )
    ) or 0

    now = datetime.now(timezone.utc)
    end_of_today = now.replace(hour=23, minute=59, second=59, microsecond=0)
    todays_tasks_rows = db.scalars(
        select(Task)
        .options(selectinload(Task.parcel))
        .where(
            Task.user_id == current_user.id,
            Task.status.in_(["pending", "in_progress"]),
            (Task.due_date.is_(None) | (Task.due_date <= end_of_today + timedelta(days=1))),
        )
        .order_by(Task.due_date.asc().nullslast(), Task.created_at.desc())
        .limit(5)
    ).all()

    recent_notifications_rows = db.scalars(
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(5)
    ).all()

    recent_analyses_rows = db.scalars(
        select(FieldAnalysis)
        .options(selectinload(FieldAnalysis.land_cover_results), selectinload(FieldAnalysis.parcel))
        .where(FieldAnalysis.user_id == current_user.id)
        .order_by(FieldAnalysis.created_at.desc())
        .limit(5)
    ).all()

    # Determine weather location without fabricating coordinates:
    # priority: caller GPS -> latest saved field centroid -> user's registered district center.
    weather_data = None
    district = current_user.farmer_profile.district if current_user.farmer_profile else None
    province = current_user.farmer_profile.province if current_user.farmer_profile else None
    location_label = ", ".join(filter(None, [district, province])) or "Pakistan"

    if include_weather:
        w_lat, w_lng = lat, lng
        w_loc = location_label
        if w_lat is None or w_lng is None:
            if first_centroid is not None:
                w_lat, w_lng = first_centroid
                w_loc = f"{active_parcels[0].name} ({location_label})"
            elif district and district.strip().lower() in DISTRICT_WEATHER_COORDS:
                w_lat, w_lng = DISTRICT_WEATHER_COORDS[district.strip().lower()]
                w_loc = location_label

        if w_lat is not None and w_lng is not None:
            weather_data = await fetch_current_weather(w_lat, w_lng, location_name=w_loc)
        else:
            weather_data = {
                "available": False,
                "source": "Open-Meteo Forecast API",
                "message": "Enable GPS or map your first field to fetch hyper-local weather.",
                "location_name": location_label,
            }

    # Honest evidence-based crop health summary: never invent NDVI percentages.
    crop_health_summary = {
        "available": False,
        "monitored_fields": 0,
        "observation_date": None,
        "source": "Sentinel-2 NDVI Satellite Monitoring (Pending Integration)",
        "status_label": "No satellite NDVI monitoring observations recorded yet",
        "note": (
            "NDVI vegetation index monitoring is scheduled for the next project phase. "
            "AeroGreen never fabricates synthetic crop-health percentages."
        ),
    }

    return {
        "user": {
            "id": str(current_user.id),
            "full_name": current_user.full_name,
            "district": district,
            "province": province,
            "location_label": location_label,
            "avatar_url": current_user.avatar_url,
        },
        "stats": {
            "total_fields": total_fields,
            "total_area_sqm": round(total_area_sqm, 2),
            "total_area_acres": round(total_area_acres, 2),
            "total_area_hectares": round(total_area_hectares, 2),
            "active_seasons": active_seasons_count,
            "pending_tasks": pending_tasks_count,
            "unread_notifications": unread_notifications_count,
        },
        "weather": weather_data,
        "crop_health": crop_health_summary,
        "recent_fields": [serialize_field(p).model_dump() for p in active_parcels[:4]],
        "todays_tasks": [
            {
                "id": str(t.id),
                "title": t.title,
                "category": t.category,
                "priority": t.priority,
                "status": t.status,
                "due_date": t.due_date.isoformat() if t.due_date else None,
                "parcel_name": t.parcel.name if t.parcel else None,
            }
            for t in todays_tasks_rows
        ],
        "recent_notifications": [
            {
                "id": str(n.id),
                "title": n.title,
                "message": n.message,
                "notification_type": n.notification_type,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat(),
            }
            for n in recent_notifications_rows
        ],
        "recent_analyses": [
            {
                "id": str(a.id),
                "parcel_id": str(a.parcel_id) if a.parcel_id else None,
                "parcel_name": a.parcel.name if a.parcel else "Ad-hoc Polygon",
                "status": a.status,
                "constructed_area_detected": a.constructed_area_detected,
                "built_up_percentage": a.built_up_percentage,
                "area_acres": (a.geometry_metrics or {}).get("area_acres"),
                "is_demonstration_data": a.is_demonstration_data,
                "created_at": a.created_at.isoformat(),
            }
            for a in recent_analyses_rows
        ],
    }
