"""Run after migration. Test records live inside one rolled-back transaction."""

import base64
from io import BytesIO
from types import SimpleNamespace as Obj
from uuid import uuid4
from PIL import Image
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session
import pytest
from app.database.connection import engine, get_db
from app.dependencies.auth import get_current_user
from app.main import app
from app.models.auth import User
from app.models.crops import Crop
from app.schemas.market import Offer, clean_photos


def photo():
    out = BytesIO()
    Image.new("RGB", (250, 200), "green").save(out, "PNG")
    return base64.b64encode(out.getvalue()).decode()


def test_photos():
    photos, thumb = clean_photos([photo()])
    assert Image.open(BytesIO(base64.b64decode(thumb))).width == 180
    assert len(photos) == 1
    with pytest.raises(ValueError):
        clean_photos(["bad!"])


def test_offer():
    data = dict(
        crop_id=uuid4(),
        price_kg="85.50",
        quantity_kg=500,
        lat=31,
        lng=73,
        area="City",
        share_contact=True,
    )
    Offer(**data)
    for invalid in [
        dict(price_kg=0),
        dict(quantity_kg=-1),
        dict(lat=91),
        dict(photos=["test"] * 4),
        dict(seller_id=uuid4()),
    ]:
        with pytest.raises(ValueError):
            Offer(**(data | invalid))


def test_market_roundtrip():
    overrides = app.dependency_overrides.copy()
    client = TestClient(app)
    with engine.connect() as conn:
        tx = conn.begin()
        db = Session(bind=conn, join_transaction_mode="create_savepoint", expire_on_commit=False)
        try:

            def account(role):
                u = User(
                    full_name="Market Test",
                    email=str(uuid4()) + "@example.com",
                    phone="+92" + str(uuid4().int)[:11],
                    password_hash="unusable",
                )
                db.add(u)
                db.flush()
                return Obj(id=u.id, phone=u.phone, user_roles=[Obj(role=Obj(name=role))])

            farmer, other, buyer, admin, garden = map(
                account, ["farmer", "farmer", "agri_buyer", "admin", "home_gardener"]
            )
            crop = db.scalar(select(Crop).limit(1))
            assert crop, "Run python -m app.database.seed first"
            area = "Test-" + uuid4().hex
            body = dict(
                crop_id=str(crop.id),
                price_kg="85",
                quantity_kg="500",
                lat=31.413,
                lng=73.1,
                area=area,
                photos=[photo()],
                share_contact=True,
            )
            app.dependency_overrides[get_db] = lambda: db

            def call(who, method, path, expect=200, **kw):
                app.dependency_overrides[get_current_user] = lambda: who
                res = client.request(method, "/api/v1/market" + path, **kw)
                assert res.status_code == expect, (path, res.status_code, res.text[:300])
                return res.json()

            call(garden, "GET", "/listings", 403)
            call(buyer, "POST", "/mine", 403, json=body)
            call(farmer, "POST", "/mine", 422, json=body | {"share_contact": False})
            uid = call(farmer, "POST", "/mine", 201, json=body)["id"]
            mine = "/mine/" + uid
            path = "/listings/" + uid
            call(other, "PUT", mine, 404, json=body)
            call(other, "DELETE", mine, 404)
            assert call(farmer, "GET", mine)["photos"]
            call(farmer, "PUT", mine, json=body | {"price_kg": 80})
            far = call(farmer, "POST", "/mine", 201, json=body | {"lat": 32})["id"]

            def find(**kw):
                return call(
                    buyer, "GET", "/listings", params=dict(q=area, lat=31.41, lng=73.1, **kw)
                )["items"]

            assert [r["id"] for r in find()] == [uid, far]
            assert len(find(radius_km=10)) == 1 and not find(min_kg=501)
            assert len(find(max_price=81)) == 1 and not find(saved=True)
            assert "phone" not in call(buyer, "GET", path)
            assert call(buyer, "GET", path + "/contact")["phone"] == farmer.phone
            for _ in range(2):
                call(buyer, "PUT", path + "/save")
            assert len(find(saved=True)) == 1
            call(buyer, "DELETE", path + "/save")
            assert not find(saved=True)
            call(buyer, "POST", path + "/report", json={"reason": "Test only"})
            assert any(x["id"] == uid for x in call(admin, "GET", "/reports")["items"])
            call(admin, "DELETE", "/reports/" + uid + "/" + str(buyer.id))
            call(admin, "DELETE", "/listings/" + far)
            call(farmer, "POST", mine + "/sold")
            assert not find()
            call(buyer, "GET", path + "/contact", 404)
            call(farmer, "DELETE", mine)
            assert tx.is_active
        finally:
            app.dependency_overrides.clear()
            app.dependency_overrides.update(overrides)
            client.close()
            db.close()
            tx.rollback()
