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


from app.services.bed_plan import Spec, plan
from app.services.garden_city import nearest
from random import Random

rules = {
    k: dict(name=k, spacing_inches=n, note="")
    for k, n in [("tomato", 24), ("spinach", 6)]
}
body = dict(
    garden_version=1,
    axis="length",
    path_cm="0",
    edge_cm="0",
    strips=[dict(code="tomato", shares=1)],
)


def calc(**patch):
    return plan(
        GardenInput(**(sample | dict(method="bed"))), Spec(**(body | patch)), rules
    )


def test_places():
    assert nearest(33.584838, 73.065785)["city"] == "Rawalpindi"
    assert nearest(30.9693, 70.9428)["city"] == "Layyah"
    assert nearest(0, 0) is None


def test_examples():
    assert calc()["plants"] == 15
    assert calc(axis="width")["plants"] == 15
    assert calc(path_cm="60.96")["plants"] == 10
    assert calc(edge_cm="0.01")["plants"] == 8
    assert calc(strips=[dict(code="spinach", shares=1)])["plants"] == 240
    assert (
        calc(strips=[dict(code="spinach", shares=1, minimum_cm="60.96")])["plants"]
        == 15
    )
    with pytest.raises(ValidationError):
        calc(strips=body["strips"] * 2)


def test_geometry():
    r = Random(550)
    for _ in range(1000):
        g = GardenInput(
            **(
                sample
                | dict(
                    length=str(Decimal(r.randrange(4000, 80000)) / 1000),
                    width=str(Decimal(r.randrange(4000, 50000)) / 1000),
                    method="bed",
                    unit=r.choice(["ft", "m"]),
                )
            )
        )
        spec = Spec(
            **(
                body
                | dict(
                    axis=r.choice(["length", "width"]),
                    edge_cm=r.randrange(20),
                    path_cm=r.randrange(75),
                    strips=[dict(code=k, shares=r.randint(1, 10)) for k in rules],
                )
            )
        )
        a = plan(g, spec, rules)
        areas = {k: Decimal(v) for k, v in a["areas"].items()}
        assert abs(areas.pop("total") - sum(areas.values())) < Decimal("1e-18")
        assert min(areas.values()) >= 0
        start = a["edge"]
        for z in a["zones"]:
            assert z["start"] == start
            start += z["width"]
            for b in z["grids"]:
                end = b["y"] + b["rows"] * z["step"]
                assert (
                    z["start"] <= b["x"] <= b["x"] + b["columns"] * z["step"] <= start
                )
                assert a["edge"] <= b["y"] <= end <= a["y"] - a["edge"]
                assert (
                    not a["path"]
                    or end <= a["path_y"]
                    or b["y"] >= a["path_y"] + a["path"]
                )
        assert start == a["x"] - a["edge"]


def test_layout_api():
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

            url = path + "/layout"
            call(b, path=url, status=404)
            call(a, path=url, role="farmer", status=403)
            assert (
                call(a, "POST", "/locate/nearby", body=dict(lat=30.9693, lon=70.9428))[
                    "place"
                ]["city"]
                == "Layyah"
            )
            assert call(a, path=url)["saved"] is None
            result = call(a, "POST", url + "/preview", body=body)
            assert result["plants"] == 15
            payload = body | dict(expected=[6096000])
            call(a, "PUT", url, 409, payload | dict(expected=[1]))
            call(a, "PUT", url, 422, payload | dict(path_cm="200"))
            rev = call(a, "PUT", url, body=payload)["revision"]
            assert not call(a, path=url)["stale"]
            call(a, "PUT", url, 409, payload)
            call(b, "DELETE", url + "?revision=" + rev, 404)
            rev2 = call(
                a, "PUT", url, body=payload | dict(revision=rev, path_cm="60.96")
            )["revision"]
            assert call(a, path=url)["saved"]["result"]["plants"] == 10
            call(a, "DELETE", url + "?revision=" + rev, 409)
            call(a, "PUT", path, body=sample | dict(version=1))
            assert call(a, path=url)["stale"]
            call(a, "DELETE", url + "?revision=" + rev2)
            assert call(a, path=url)["saved"] is None
            assert tx.is_active
        finally:
            app.dependency_overrides.clear()
            app.dependency_overrides.update(prev)
            client.close()
            db.close()
            tx.rollback()


def test_container_and_dense():
    from fastapi import HTTPException
    with pytest.raises(HTTPException):
        plan(GardenInput(**sample), Spec(**body), rules)
    opts = dict(body, strips=[dict(code="spinach", shares=1, minimum_cm="30.48")])
    assert plan(GardenInput(**sample), Spec(**opts), rules)["plants"] == 60
    g = GardenInput(**(sample | dict(length="1000", width="1000", unit="m", method="bed")))
    opts["strips"][0]["minimum_cm"] = "0"
    a = plan(g, Spec(**opts), rules)
    assert a["plants"] == (10000000 // 1524) ** 2
    assert len(a["zones"][0]["grids"]) == 1
