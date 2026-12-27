from starlette.concurrency import run_in_threadpool
from app.services.garden_city import nearest
from fastapi import APIRouter, Depends, Query

from app.dependencies.auth import get_current_user
from app.gis.providers.weather_provider import fetch_current_weather, fetch_weather_forecast
from app.models.auth import User

router = APIRouter(prefix="/weather", tags=["Weather"])


@router.get("/current")
async def get_current_weather(
    lat: float = Query(ge=-90, le=90),
    lng: float = Query(ge=-180, le=180),
    location_name: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
):
    return await fetch_current_weather(lat, lng, location_name=location_name)


@router.get("/forecast")
async def get_weather_forecast(
    lat: float = Query(ge=-90, le=90),
    lng: float = Query(ge=-180, le=180),
    days: int = Query(default=7, ge=1, le=14),
    location_name: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
):
    if location_name == "Current GPS Location":
        try:
            place = await run_in_threadpool(nearest, lat, lng)
        except (OSError, ValueError, IndexError):
            place = None
        location_name = (
            f"Near {place['city']}, {place['country']}" if place else "Current GPS location"
        )
    return await fetch_weather_forecast(lat, lng, days=days, location_name=location_name)
