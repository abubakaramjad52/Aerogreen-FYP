from fastapi import APIRouter, Depends, HTTPException, Query, status
import httpx
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.gis.geometry import PolygonValidationError, compute_polygon_metrics
from app.models.auth import User
from app.schemas.fields import GeoJSONPolygonRequest

router = APIRouter(prefix="/gis", tags=["GIS Geometry & Location"])


@router.post("/validate-polygon")
def validate_polygon(
    payload: GeoJSONPolygonRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        metrics = compute_polygon_metrics(payload.geometry, db=db)
        return {
            "is_valid": True,
            "message": metrics["validation_message"],
            "vertex_count": metrics["vertex_count"],
            "area_sqm": metrics["area_sqm"],
            "geojson": metrics["geojson"],
        }
    except PolygonValidationError as exc:
        return {
            "is_valid": False,
            "message": str(exc),
            "issues": exc.issues,
        }


@router.post("/polygon-metrics")
def calculate_polygon_metrics(
    payload: GeoJSONPolygonRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return compute_polygon_metrics(payload.geometry, db=db)
    except PolygonValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"message": str(exc), "issues": exc.issues},
        )


@router.get("/search-location")
async def search_location(
    q: str = Query(min_length=2, max_length=120),
    current_user: User = Depends(get_current_user),
):
    """Search locations via OpenStreetMap Nominatim (prioritizing Pakistan)."""
    settings = get_settings()
    if not settings.external_providers_enabled:
        return {"available": False, "results": [], "message": "External geocoding provider disabled."}

    params = {
        "q": q.strip(),
        "format": "jsonv2",
        "limit": 6,
        "countrycodes": "pk",
        "addressdetails": 1,
    }
    try:
        async with httpx.AsyncClient(timeout=settings.external_http_timeout_seconds) as client:
            resp = await client.get(
                settings.nominatim_api_url,
                params=params,
                headers={"User-Agent": "AeroGreen-FYP-SmartAg/1.0"},
            )
            resp.raise_for_status()
            items = resp.json()
    except Exception as exc:
        return {"available": False, "results": [], "message": f"Location search unavailable: {type(exc).__name__}"}

    return {
        "available": True,
        "source": "OpenStreetMap Nominatim",
        "results": [
            {
                "display_name": it.get("display_name"),
                "latitude": float(it["lat"]),
                "longitude": float(it["lon"]),
                "type": it.get("type"),
            }
            for it in items
            if "lat" in it and "lon" in it
        ],
    }
