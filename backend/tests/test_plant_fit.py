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


from app.services import garden_weather as w
from datetime import timedelta
from fastapi import HTTPException
from concurrent.futures import ThreadPoolExecutor


def data():
    return dict(
        timezone="Asia/Karachi",
        daily_units=dict(
            temperature_2m_max="°C", temperature_2m_min="°C", rain_sum="mm"
        ),
        daily=dict(
            time=[
                (w.today("Asia/Karachi") + timedelta(days=i)).isoformat()
                for i in range(7)
            ],
            temperature_2m_max=[20] * 7,
            temperature_2m_min=[11] * 7,
            rain_sum=[1] * 7,
        ),
        current=dict(relative_humidity_2m=50),
        current_units=dict(relative_humidity_2m="%"),
    )


@pytest.fixture(autouse=True)
def isolated():
    w._cache.clear()
    yield
    w._cache.clear()


def test_weather(monkeypatch):
    calls = []

    def fake(url, params):
        calls.append(params)
        return data()

    monkeypatch.setattr(w, "fetch", fake)
    with ThreadPoolExecutor(8) as pool:
        rows = list(pool.map(lambda _: w.forecast(0, 0), range(32)))
    assert len(calls) == 1 and rows[0]["rain"] == 7
    w.forecast(0, -1)
    assert len(calls) == 2
    monkeypatch.setattr(w, "monotonic", lambda: 10**12)
    w.forecast(0, -1)
    assert len(calls) == 3


def test_invalid_weather(monkeypatch):
    for k, v in [
        ("time", ["2000-01-01"] * 7),
        ("rain_sum", [None] * 7),
        ("temperature_2m_max", [5] * 7),
        ("temperature_2m_min", []),
    ]:
        d = data()
        d["daily"][k] = v
        monkeypatch.setattr(w, "fetch", lambda *a: d)
        with pytest.raises(HTTPException) as exc:
            w.forecast(1, 2)
        assert exc.value.status_code == 503
    assert not w._cache


def test_recommendations(monkeypatch):
    week = data()
    calls = []

    def fake(url, params):
        calls.append(params)
        if "geocoding" in url:
            return dict(
                results=[
                    dict(
                        name="Lahore", country="Pakistan", latitude=31.5, longitude=74.3
                    )
                ]
            )
        return week

    monkeypatch.setattr(w, "fetch", fake)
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

            obj = call(a, "POST", status=201, body=sample | dict(method="bed"))
            path = "/" + obj["id"]
            url = path + "/recommendations"
            body = dict(version=1, city=dict(lat=31.5, lon=74.3))
            call(a, "POST", url, 422, dict(version=1))
            call(b, "POST", url, 404, body)
            call(a, "POST", url, 403, body, "farmer")
            call(a, "POST", url, 422, dict(version=1, city=dict(lat=91, lon=12)))
            assert not calls
            assert (
                call(a, path=path + "/cities?q=Lahore")[0]["label"]
                == "Lahore, Pakistan"
            )
            items = call(a, "POST", url, body=body)["items"]
            assert len(items) == 12
            assert {x["code"] for x in items if x["status"] == "match"} == {
                "lettuce",
                "spinach",
            }
            call(
                a,
                "PUT",
                path,
                body=sample
                | dict(
                    version=1,
                    sunlight="7",
                    latitude=0,
                    longitude=0,
                    method="bed",
                    width="1",
                ),
            )
            call(a, "POST", url, 409, body)
            week["daily"]["temperature_2m_max"] = [30] * 7

            def check():
                w._cache.clear()
                return {
                    r["code"]: r["status"]
                    for r in call(a, "POST", url, body=dict(version=2))["items"]
                }

            status = check()
            assert (
                calls[-1]["latitude"] == 0
                and status["bean"] == "match"
                and status["tomato"] == "wait"
                and status["spinach"] == "wait"
            )
            week["daily"]["temperature_2m_min"][0] = -1
            assert set(check().values()) == {"wait"}
            call(a, "PUT", path, body=sample | dict(version=2, space_type="indoor"))
            call(a, "POST", url, 422, body | dict(version=3))
            inside = call(
                a, "POST", url, body=dict(version=3, room=dict(temperature=21, sun=6))
            )
            assert len(inside["items"]) == 6 and not inside["items"][0]["issues"]
            call(
                a, "POST", url, 422, dict(version=3, room=dict(temperature=21, sun=25))
            )
            assert tx.is_active
        finally:
            app.dependency_overrides.clear()
            app.dependency_overrides.update(prev)
            client.close()
            db.close()
            tx.rollback()


def test_boundaries():
    from app.services.plant_fit import assess

    rule = dict(
        name="Bean", season="warm", min_sun=6, low_f=70, high_f=95, spacing_inches=6
    )

    def status(days=7, low=15, **changes):
        g = sample | dict(method="bed", width="0.5", sunlight="6") | changes
        week = dict(highs=[35] * days + [36] * (7 - days), lows=[low] * 7)
        return assess(g, week, [rule])[0]["status"]

    assert status() == "match"
    assert status(width="0.499") == status(sunlight="5.99") == "wait"
    assert status(width="0.153", unit="m") == "match"
    assert status(width="0.152", unit="m") == "wait"
    assert (
        status(5)
        == status(low=9)
        == status(method="pots")
        == status(water="low")
        == "check"
    )
    assert status(4) == status(low=0) == "wait"
