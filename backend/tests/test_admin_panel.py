"""Use a rollback-only outer transaction with actual sessions, credentials and roles."""

from uuid import uuid4
from datetime import datetime, timezone, timedelta
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.main import app
from app.database.connection import get_db, engine
from app.models.auth import User, UserRole, Role
from app.models.crops import Crop
from app.core.security import hash_password
from app.models.operations import Notification


def test_panel():
    original = app.dependency_overrides.copy()
    client = TestClient(app)
    with engine.connect() as conn:
        outer = conn.begin()
        db = Session(bind=conn, join_transaction_mode="create_savepoint", expire_on_commit=False)
        try:
            app.dependency_overrides[get_db] = lambda: db

            def call(cred, verb, path, code=200, **kw):
                r = client.request(verb, "/api/v1/" + path, headers=cred, **kw)
                assert r.status_code == code, (path, r.status_code, r.text[:200])
                return r.json()

            password = "ExampleOnly7" + uuid4().hex

            def fake():
                return dict(
                    full_name="Panel test",
                    email=uuid4().hex + "@example.com",
                    phone="+923" + str(uuid4().int)[:9],
                )

            def login(email, code=200):
                result = call(
                    {}, "POST", "auth/login", code, json=dict(identifier=email, password=password)
                )
                if code == 200:
                    return {"Authorization": "Bearer " + result["access_token"]}

            staff = User(**fake(), password_hash=hash_password(password), is_verified=True)
            db.add(staff)
            db.flush()
            db.add(
                UserRole(
                    user_id=staff.id, role_id=db.scalar(select(Role.id).where(Role.name == "admin"))
                )
            )
            db.commit()
            auth = login(staff.email)

            def admin(path, method="GET", code=200, **kw):
                return call(auth, method, "admin/" + path, code, **kw)

            call({}, "GET", "admin/overview", 401)
            admin("users/" + str(staff.id) + "/block", "POST", 403)
            person = dict(**fake(), role="farmer")
            admin("users", "POST", 422, json=person | dict(role="admin", password=password))
            uid = admin("users", "POST", 201, json=person | dict(password=password))["id"]
            key = "users/" + uid
            admin(key, "PUT", json=person | dict(full_name="Changed Name"))
            before = admin("overview")
            user = login(person["email"])
            other = login(person["email"])
            call(user, "POST", "presence")
            call(user, "GET", "admin/users", 403)
            call(user, "POST", "admin/notices", 403, json={})
            after = admin("overview")
            assert (
                after["signed_in"] == before["signed_in"] + 1
                and after["online"] == before["online"] + 1
            )
            rows = admin("users", params={"state": "online", "q": person["email"]})["items"]
            assert rows[0]["full_name"] == "Changed Name" and "password_hash" not in rows[0]
            body = dict(
                title="Test fault",
                message="Map service unavailable",
                kind="issue",
                audience="individual",
                recipient_id=uid,
            )
            admin("notices", "POST", 422, json=body)
            eta = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
            sent = admin("notices", "POST", 201, json=body | dict(eta=eta))
            nid = "notices/" + sent["id"]
            assert sent["sent"] == 1
            msg = call(user, "POST", "presence")["notice"]
            assert "PKT" in msg["message"]
            call(user, "PATCH", "notifications/" + msg["id"] + "/read")
            assert admin("notices")["items"][0]["read"] == 1
            admin(nid + "/edit", "POST", json=dict(title="New time", message="Test delay", eta=eta))
            assert "New time" in call(user, "POST", "presence")["notice"]["title"]
            admin(nid + "/resolve", "POST")
            assert "Resolved" in call(user, "POST", "presence")["notice"]["title"]
            admin(nid + "/withdraw", "POST")
            assert db.get(Notification, msg["id"]) is None
            crop = db.scalar(select(Crop).limit(1))
            offer = call(
                user,
                "POST",
                "market/mine",
                201,
                json=dict(
                    crop_id=str(crop.id),
                    quantity_kg=10,
                    price_kg=8,
                    area=uid,
                    lat=31,
                    lng=73,
                    share_contact=True,
                ),
            )
            listing = "listings/" + offer["id"]
            assert admin("listings", params=dict(q=uid))["items"][0]["id"] == offer["id"]
            assert "reports" in admin(listing)
            admin(listing + "/remove", "POST")
            admin(listing + "/restore", "POST")
            admin(key + "/logout", "POST")
            for token in (user, other):
                call(token, "GET", "auth/me", 401)
            admin(key + "/block", "POST")
            login(person["email"], 403)
            admin(key + "/unblock", "POST")
            admin(key + "/archive", "POST")
            assert admin("users", params=dict(q=person["email"], state="archived"))["items"][0][
                "archived"
            ]
            admin(key + "/restore", "POST")
            assert outer.is_active
        finally:
            app.dependency_overrides.clear()
            app.dependency_overrides.update(original)
            client.close()
            db.close()
            outer.rollback()
