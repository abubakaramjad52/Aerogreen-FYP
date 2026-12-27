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


def test_area():
    assert areas(Decimal(10), Decimal(6), "ft") == dict(ft2="60", m2="5.5741824", approx_ft2=False)
    assert areas(Decimal(1), Decimal(1), "m") == dict(ft2="10.76391042", m2="1", approx_ft2=True)
    assert areas(Decimal("0.001"), Decimal("0.001"), "ft")["m2"] == "0.00000009290304"
    assert areas(Decimal("1.25"), Decimal("4.2"), "m")["m2"] == "5.25"
    for i in range(1, 1001):
        n = Decimal(i) / 1000
        assert Decimal(areas(n, n, "ft")["m2"]) == (n * Decimal("0.3048")) ** 2


def test_inputs():
    for bad in [
        dict(length="0"),
        dict(length=True),
        dict(length="NaN"),
        dict(width="1.1234"),
        dict(width=-1),
        dict(unit="yd"),
        dict(sunlight=25),
        dict(sunlight=-1),
        dict(water="unlimited"),
        dict(latitude=10),
        dict(longitude=190, latitude=2),
        dict(name=" "),
        dict(owner_id=str(uuid4())),
        dict(area=8),
    ]:
        with pytest.raises(ValidationError):
            GardenInput(**(sample | bad))
    for hours in (0, 24):
        GardenInput(**(sample | dict(sunlight=hours, latitude="0", longitude="0")))


def test_garden_api():
    prev = app.dependency_overrides.copy()
    client = TestClient(app)
    with engine.connect() as conn:
        tx = conn.begin()
        db = Session(bind=conn, join_transaction_mode="create_savepoint", expire_on_commit=False)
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

            def call(user, method="GET", path="", status=200, body=None, role="home_gardener"):
                subject = Obj(id=user, user_roles=[Obj(role=Obj(name=role))])
                app.dependency_overrides[get_current_user] = lambda: subject
                res = client.request(method, "/api/v1/gardens" + path, json=body)
                assert res.status_code == status, (path, res.status_code, res.text[:300])
                return res.json()

            assert client.get("/api/v1/gardens").status_code == 401
            for role in ("farmer", "agri_buyer", "admin"):
                call(a, status=403, role=role)
                call(a, "POST", status=403, body=sample, role=role)
            call(a, "POST", status=422, body=sample | dict(length="0"))
            gps = sample | dict(latitude="31.123456", longitude="74.5", notes="Railings")
            preview = call(a, "POST", "/preview", body=gps)
            assert call(a)["items"] == []
            obj = call(a, "POST", status=201, body=gps)
            assert obj["area"] == preview["area"] and obj["latitude"] == "31.123456"
            path = "/" + obj["id"]
            assert call(a, path=path)["area"]["ft2"] == "60"
            assert call(b)["items"] == []
            call(b, path=path, status=404)
            call(b, "PUT", path, 404, sample | dict(version=1))
            call(b, "DELETE", path + "?version=1", 404)
            call(a, "POST", status=409, body=sample | dict(name="  KITCHEN   Herbs "))
            call(b, "POST", status=201, body=sample)
            updated = call(a, "PUT", path, body=sample | dict(unit="m", width="3", version=1))
            assert (
                updated["version"] == 2
                and updated["area"]["m2"] == "30"
                and updated["latitude"] is None
            )
            call(a, "PUT", path, 409, sample | dict(version=1))
            call(a, "DELETE", path + "?version=1", 409)
            assert len(call(a, path="?q=herBS")["items"]) == 1
            assert not call(a, path="?q=%25")["items"]
            call(a, "DELETE", path + "?version=2")
            call(a, path=path, status=404)
            assert not call(a)["items"] and len(call(b)["items"]) == 1
            assert tx.is_active
        finally:
            app.dependency_overrides.clear()
            app.dependency_overrides.update(prev)
            client.close()
            db.close()
            tx.rollback()
