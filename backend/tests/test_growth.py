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


from app.routers.growth import jpeg, dates
from datetime import date
from io import BytesIO
from PIL import Image
import base64
from fastapi import HTTPException


def image():
    out = BytesIO()
    Image.new("RGB", (1200, 600), "green").save(out, "PNG")
    return base64.b64encode(out.getvalue()).decode()


def test_photos():
    assert Image.open(BytesIO(jpeg(image()))).size == (900, 450)
    with pytest.raises(HTTPException):
        jpeg("bad")


def test_harvest():
    r = dates(dict(start_day=date(2024, 2, 28), min_days=1, max_days=2))
    assert r["earliest"] == date(2024, 2, 29) and r["latest"] == date(2024, 3, 1)
    assert (
        dates(dict(start_day=date.today(), min_days=None, max_days=None))["latest"]
        is None
    )


def test_growth_api():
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

            url = path + "/growth"
            plant = dict(
                offset=0,
                start_day="2024-02-28",
                start_kind="seed",
                min_days=50,
                max_days=60,
                crop="tomato",
            )
            call(b, path=url, status=404)
            call(a, path=url, status=403, role="farmer")
            call(a, "POST", url, 422, plant | dict(min_days=61))
            call(a, "POST", url, 422, plant | dict(start_day="2100-01-01"))
            pid = call(a, "POST", url, body=plant)["id"]
            u = url + "/" + pid
            assert call(a, path=url)["items"][0]["earliest"] == "2024-04-18"
            assert call(a, path="/growth/reminders")[0]["next_check"] == "2024-03-06"
            entry = dict(
                version=1,
                offset=0,
                observed="2024-03-01",
                height=2.25,
                stage="sprout",
                photo=image(),
            )
            call(a, "POST", u + "/entries", 422, entry | dict(observed="2024-01-01"))
            eid = call(a, "POST", u + "/entries", body=entry)["id"]
            entry["version"] = 2
            call(a, "POST", u + "/entries", 409, entry)
            call(
                a,
                "POST",
                url + "?pid=" + pid,
                422,
                plant | dict(version=2, start_day="2024-04-01"),
            )
            pic = u + "/photo/" + eid
            call(b, path=pic, status=404)
            assert call(a, path=pic)["jpeg"]
            assert call(a, path="/growth/reminders")[0]["next_check"] == "2024-03-08"
            call(
                a,
                "POST",
                u + "/entries?eid=" + eid,
                body=entry | dict(photo=None, clear=True),
            )
            call(a, path=pic, status=404)
            call(a, "PUT", u, 409, dict(version=2, offset=0, finish=True))
            call(a, "PUT", u, body=dict(version=3, offset=0, finish=True))
            assert not call(a, path="/growth/reminders")
            call(a, "PUT", u, body=dict(version=4, offset=0, finish=False))
            call(a, "DELETE", u + "?version=5&eid=" + eid)
            assert not call(a, path=u)["entries"]
            call(a, "DELETE", u + "?version=6")
            assert not call(a, path=url)["items"]
            assert tx.is_active
        finally:
            app.dependency_overrides.clear()
            app.dependency_overrides.update(prev)
            client.close()
            db.close()
            tx.rollback()
