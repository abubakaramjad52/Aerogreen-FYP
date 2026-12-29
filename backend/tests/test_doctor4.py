"""No live app database required."""

from types import SimpleNamespace as Obj
from datetime import timedelta
from uuid import uuid4
import json, runpy
from pathlib import Path
from sqlalchemy import create_engine, text, select
from sqlalchemy.orm import Session
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.compiler import compiles
from alembic.migration import MigrationContext
from alembic.operations import Operations
from fastapi import FastAPI
from fastapi.testclient import TestClient
from app.routers import doctor4 as d
from app.models.operations import Notification, AuditLog
from app.models.crop_doctor import CropDoctorScan


@compiles(JSONB, "sqlite")
def to_json(*a, **kw):
    return "JSON"


def test_routes(tmp_path):
    engine = create_engine("sqlite:///" + str(tmp_path / "offline.sqlite"))
    with engine.begin() as c:
        c.execute(text("create table users(id CHAR(32) primary key)"))
        for model in [
            CropDoctorScan,
            d.Report,
            Notification,
            AuditLog,
            d.UserPreference,
        ]:
            model.__table__.create(c)
        with Operations.context(MigrationContext.configure(c)):
            runpy.run_path(
                str(
                    Path(__file__).resolve().parents[1]
                    / "alembic/versions/4da731ca1001_doctor4.py"
                )
            )["upgrade"]()
    user = Obj(id=uuid4())

    def role(name):
        user.user_roles = [Obj(role=Obj(name=name))]

    role("farmer")

    def scan(owner, crop, days=0):
        return d.Report(
            id=uuid4(),
            user_id=owner,
            scan_id=uuid4(),
            plant_type=crop,
            condition_name="Possible early blight",
            affected_part="Leaf",
            condition_code="early_blight",
            condition_category="disease",
            model_version="pilot-sample",
            analysis_mode="ml_model",
            analysis_method="test",
            data_source="test",
            confidence_score=82,
            disclaimer="test",
            created_at=d.now() + timedelta(days=days),
        )

    r = scan(user.id, "Tomato")
    new = scan(user.id, "Tomato", 2)
    other = scan(uuid4(), "Tomato", 1)
    diff = scan(user.id, "Potato", 1)
    with Session(engine, expire_on_commit=False) as db:
        db.add_all([r, new, other, diff])
        db.commit()

    def dep():
        with Session(engine, expire_on_commit=False, autoflush=False) as db:
            yield db

    app = FastAPI()
    app.include_router(d.router)
    app.include_router(d.staff)
    app.dependency_overrides[d.get_db] = dep
    app.dependency_overrides[d.get_current_user] = lambda: user
    c = TestClient(app)
    staff = "/admin/doctor-care"
    url = "/doctor-care/reports/" + str(r.id)
    assert c.get(staff).status_code == 403
    assert c.get("/doctor-care/reports/" + str(other.id)).status_code == 404
    assert c.get(url).json()["guide"]["code"] == "b0_29"
    assert len(c.get("/doctor-care/library").json()) == 26
    assert len(c.get(url + "/options").json()) == 1
    for f, code in [(diff, 422), (other, 404)]:
        assert c.put(url, json={"follow": str(f.id), "version": 0}).status_code == code
    b = dict(
        version=0,
        due=(d.now() + timedelta(days=1)).isoformat(),
        note="Field A",
        follow=str(new.id),
    )
    with Session(engine) as db:
        pref = d.UserPreference(user_id=user.id, notify_task_reminders=False)
        db.add(pref)
        db.commit()
        assert c.put(url, json=b).status_code == 422
        pref.notify_task_reminders = True
        db.commit()
    result = c.put(url, json=b)
    assert result.status_code == 200, result.text
    assert result.json()["plan"]["follow"]["id"] == str(new.id)
    assert c.put(url, json=b).status_code == 409
    assert len(c.get("/doctor-care/plans").json()) == 1
    with Session(engine) as db:
        assert d.deliver(db) == 0
        db.get(d.Plan, r.id).due = d.now() - timedelta(hours=1)
        db.commit()
        assert d.deliver(db) == 1 and d.deliver(db) == 0
        assert db.scalars(select(Notification)).one().user_id == user.id
    role("admin")
    assert c.get(url).status_code == 403
    rows = c.get(staff).json()
    for row in rows:
        d.Sheet.model_validate(row["sheet"])
    row = next(x for x in rows if x["code"] == "b0_29")
    path = staff + "/b0_29"
    row["sheet"]["title"] = "Updated title"
    assert c.put(path, json=dict(row, op="draft")).status_code == 200
    row["version"] = 2
    assert c.put(path, json=dict(row, op="publish")).status_code == 422
    assert c.put(path, json=dict(row, op="publish", reviewed=True)).status_code == 200
    role("home_gardener")
    assert c.get(url).json()["guide"]["title"] == "Updated title"
    role("admin")
    assert c.put(path, json=dict(row, op="disable", version=3)).status_code == 200
    assert (
        c.put(staff + "/new", json=dict(row, op="draft", version=0)).status_code == 200
    )
    role("farmer")
    assert not c.get(url).json()["guide"]
    assert c.put(url, json=dict(version=1, done=True)).json()["plan"]["done"]
    with Session(engine) as db:
        assert len(db.scalars(select(AuditLog)).all()) == 4


def test_fail_closed():
    r = Obj(
        analysis_mode="ml_model",
        model_version="b0-test-3d1f8d812165+gate-f039252f",
        condition_code="b0_29",
        confidence_score=94,
        affected_part="Leaf",
        plant_type="Tomato",
    )
    assert d.key(r) == "b0_29"
    for code in ["b0_15", "b0_25", "unknown_condition"]:
        r.condition_code = code
        assert d.key(r) is None
    r.condition_code = "b0_29"
    r.confidence_score = 20
    assert d.key(r) is None
    r.confidence_score = 99
    r.analysis_mode = "demonstration"
    assert d.key(r) is None
