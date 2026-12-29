# AeroGreen FarmerDesk v1
# AeroGreen Doctor4 integration
from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.dependencies.permissions import require
from app.routers import admin_summary
from app.core.config import get_settings
from app.database.connection import SessionLocal, check_database_ready
from app.database.seed import seed_reference_data
from app.routers import (
    analytics,
    auth,
    crop_doctor,
    crops,
    dashboard,
    fields,
    gis,
    notifications,
    tasks,
    users,
    weather,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Ensure default roles and reference Pakistani crop thresholds exist on startup.
    try:
        with SessionLocal() as db:
            seed_reference_data(db)
    except Exception as exc:
        logging.getLogger("aerogreen").warning("Startup seed skipped: %s", exc)
    import asyncio
    from contextlib import suppress
    job=asyncio.create_task(doctor4.worker())
    try:
        yield
    finally:
        job.cancel()
        with suppress(asyncio.CancelledError):
            await job


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description=(
        "AeroGreen Smart Agriculture Platform REST API (FYP 40% Evaluation Milestone). "
        "Provides JWT authentication, PostgreSQL/PostGIS field boundary management & versioning, "
        "evidence-based land-cover and soil analytics, preliminary crop suitability, weather, "
        "crop seasons, tasks, and notifications."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list if settings.is_production else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["System"])
def health():
    return {"status": "ok", "service": settings.app_name, "environment": settings.app_env}


@app.get("/ready", tags=["System"])
def ready():
    ok, info = check_database_ready()
    if not ok:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "not_ready", "database": "unreachable", "detail": info},
        )
    return {"status": "ready", "database": "connected", "postgis_version": info}


prefix = settings.api_v1_prefix
app.include_router(admin_summary.router, prefix=prefix)
app.include_router(auth.router, prefix=prefix)
app.include_router(users.router, prefix=prefix)
app.include_router(dashboard.router, prefix=prefix, dependencies=[require("farm")])
app.include_router(fields.router, prefix=prefix, dependencies=[require("farm")])
app.include_router(gis.router, prefix=prefix, dependencies=[require("farm")])
from app.routers import scenarios
app.include_router(scenarios.router, prefix=prefix, dependencies=[require("farm")])
app.include_router(analytics.router, prefix=prefix, dependencies=[require("farm")])
app.include_router(weather.router, prefix=prefix, dependencies=[require("weather")])
app.include_router(crops.router, prefix=prefix)
app.include_router(crop_doctor.router, prefix=prefix, dependencies=[require("doctor")])
app.include_router(tasks.router, prefix=prefix, dependencies=[require("farm")])
app.include_router(notifications.router, prefix=prefix)

from app.routers import market
app.include_router(market.router, prefix=prefix)

from app.routers import admin_panel
from app.routers import farmer_support
app.include_router(farmer_support.router, prefix=prefix)
app.include_router(admin_panel.router, prefix=prefix)
app.include_router(admin_panel.presence, prefix=prefix)

from app.routers import gardens
app.include_router(gardens.router, prefix=prefix)

from app.routers import bed_planner
app.include_router(bed_planner.router, prefix=prefix)

from app.routers import watering
app.include_router(watering.router, prefix=prefix)

from app.routers import growth
app.include_router(growth.router, prefix=prefix)

from app.routers import doctor4
app.include_router(doctor4.router,prefix=prefix)
app.include_router(doctor4.staff,prefix=prefix)
