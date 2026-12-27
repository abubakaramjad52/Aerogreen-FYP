from decimal import Decimal
from uuid import uuid4
from types import SimpleNamespace as Obj
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.orm import Session
from app.main import app
from app.database.connection import engine, get_db
from app.dependencies.auth import get_current_user
from app.models.auth import User
from app.schemas.garden import GardenInput, areas

sample = dict(
    name="Kitchen herbs",
    space_type="balcony",
    length="10",
    width="6",
    unit="ft",
    sunlight="5.25",
    water="medium",
    method="pots",
    preference="herbs",
    experience="beginner",
    location="Lahore",
)


from app.services import water_plan as wp
from datetime import timedelta


def forecast():
    zone = "Asia/Karachi"
    return dict(
        timezone=zone,
        daily_units={wp.ET: "mm", wp.RAIN: "mm", wp.LOW: "°C", wp.HIGH: "°C"},
        daily={
            "time": [
                (wp.weather.today(zone) + timedelta(days=i)).isoformat()
                for i in range(7)
            ],
            wp.LOW: [14] * 7,
            wp.HIGH: [28] * 7,
            wp.RAIN: [0, 12, 0, 0, 0, 0, 0],
            wp.ET: [4] * 7,
        },
    )


def test_amount():
    data = wp.decode(forecast())
    z = dict(step=10000000, count=2, code="tomato")
    r = wp.estimate(z, "bed", "mid", data)
    assert r["days"][0]["litres"] == "9.20"
    assert "precipitation" in r["days"][1]["note"]
    assert wp.estimate(z, "bed", "initial", data)["days"][0]["litres"] == "4.80"
    assert wp.estimate(z, "bed", "end", data)["days"][0]["litres"] == "5.60–7.20"
    assert wp.estimate(z, "bed", "unsure", data)["days"][0]["litres"] is None
    assert wp.estimate(z, "bed", "mid", data)["days"][1]["litres"] == "9.20"


def test_guardrails():
    data = wp.decode(forecast())
    data["low"][0] = -1
    for code in wp.KC:
        z = dict(code=code, step=5000000, count=6)
        for m in ["pots", "bags", "mixed", "bed"]:
            d = wp.estimate(z, m, "mid", data)["days"]
            assert d[0]["litres"] is None
            assert (d[1]["litres"] is None) == (m != "bed")


def test_bad_data():
    for k, bad in [
        (wp.ET, [None] * 7),
        (wp.LOW, [32] * 7),
        (wp.RAIN, [-1] * 7),
        ("time", []),
    ]:
        d = forecast()
        d["daily"][k] = bad
        with pytest.raises(ValueError):
            wp.decode(d)


def test_water_api(monkeypatch):
    monkeypatch.setattr(wp.weather, "_cache", wp.weather.OrderedDict())
    requests = []

    def fake(url, params):
        requests.append(params)
        return forecast()

    monkeypatch.setattr(wp.weather, "fetch", fake)
    monkeypatch.setattr(
        __import__("app.core.config", fromlist=["get_settings"]).get_settings(),
        "external_providers_enabled",
        True,
    )
    prev = app.dependency_overrides.copy()
    client = TestClient(app)
    with engine.connect() as conn:
        tx = conn.begin()
        db = Session(
            bind=conn, join_transaction_mode="create_savepoint", expire_on_commit=False
        )
        try:
            app.dependency_overrides[get_db] = lambda: db

            def person():
                row = User(
                    full_name="Test Garden",
                    email=uuid4().hex + "@example.com",
                    phone="+923" + str(uuid4().int)[:9],
                    password_hash="unused",
                )
                db.add(row)
                db.flush()
                return row.id

            a, b = person(), person()
            db.commit()

            def call(
                user, method="GET", path="", status=200, body=None, role="home_gardener"
            ):
                subject = Obj(id=user, user_roles=[Obj(role=Obj(name=role))])
                app.dependency_overrides[get_current_user] = lambda: subject
                res = client.request(method, "/api/v1/gardens" + path, json=body)
                assert res.status_code == status, (
                    path,
                    res.status_code,
                    res.text[:300],
                )
                return res.json()

            obj = call(
                a,
                "POST",
                status=201,
                body=sample | dict(method="bed", latitude=30.96, longitude=70.94),
            )
            path = "/" + obj["id"]
            rev = call(
                a,
                "PUT",
                path + "/layout",
                body=dict(
                    garden_version=1,
                    axis="length",
                    path_cm="60.96",
                    edge_cm="0",
                    strips=[dict(code="tomato", shares=1)],
                    expected=[6096000],
                ),
            )["revision"]
            url = path + "/watering"
            req = dict(layout=rev, crop="tomato", stage="mid")
            call(b, "POST", url, 404, req)
            call(a, "POST", url, 403, req, "farmer")
            call(a, "POST", url, 422, req | dict(crop="lettuce"))
            assert not requests
            result = call(a, "POST", url, body=req)
            assert result["area"] == "3.72" and result["days"][0]["litres"] == "17.09"
            log = req | dict(
                day=result["days"][0]["date"], moisture="dry", watered=True
            )
            call(a, "PUT", url, 409, log | dict(day="2000-01-01"))
            token = call(a, "PUT", url, body=log)["revision"]
            call(a, "PUT", url, 409, log)
            call(a, "PUT", url, body=log | dict(previous=token, moisture="moist"))
            rows = call(a, "POST", url, body=req)["history"]
            assert len(rows) == 1 and rows[0]["moisture"] == "moist"
            assert len(requests) == 1
            call(a, "PUT", path, body=sample | dict(version=1))
            call(a, "POST", url, 409, req)
            call(
                a,
                "PUT",
                path,
                body=sample | dict(version=2, method="bed", space_type="indoor"),
            )
            latest = call(a, path=path + "/layout")
            assert not latest["stale"] and latest["saved"]["revision"] != rev
            indoor = req | dict(layout=latest["saved"]["revision"], offset=300)
            week6 = call(a, "POST", url, body=indoor)
            assert (
                len(week6["days"]) == 7
                and week6["history"][0]["current_layout"] is False
            )
            assert (
                all(d["litres"] is None for d in week6["days"]) and len(requests) == 1
            )
            call(
                a,
                "PUT",
                url,
                body=indoor
                | dict(day=week6["days"][0]["date"], moisture="wet", watered=False),
            )
            archive = call(a, path=url + "/history")
            assert len(archive["items"]) == 2 and not archive["more"]
            call(b, path=url + "/history", status=404)
            call(a, path=url + "/history?offset=-1", status=422)
            assert tx.is_active
        finally:
            app.dependency_overrides.clear()
            app.dependency_overrides.update(prev)
            client.close()
            db.close()
            tx.rollback()
