"""Integration tests for AI Crop Doctor against live PostgreSQL and Pillow image pipeline."""
from io import BytesIO
import re
import uuid

from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import delete, select

from app.database.connection import SessionLocal
from app.main import app
from app.models.auth import User
from app.models.crop_doctor import CropDoctorScan
from app.services.image_processing import resolve_private_image_path

client = TestClient(app)


def _make_sample_image(fmt: str = "JPEG", size: tuple[int, int] = (256, 256), color=(46, 130, 72)) -> bytes:
    buf = BytesIO()
    Image.new("RGB", size, color=color).save(buf, format=fmt)
    return buf.getvalue()


def _create_verified_user(capsys, tag: str) -> tuple[str, dict]:
    suffix = uuid.uuid4().hex[:8]
    digits = str(int(suffix, 16))[:7].zfill(7)
    email = f"cd_{tag}_{suffix}@aerogreen.pk"
    payload = {
        "full_name": f"CropDoc {tag}",
        "email": email,
        "phone": f"+92301{digits}",
        "password": "StrongPass123",
        "confirm_password": "StrongPass123",
        "preferred_language": "en",
        "province": "Punjab",
        "district": "Faisalabad",
        "accept_terms": True,
        "accept_privacy": True,
        "accept_account_processing": True,
        "optional_data_sharing": False,
    }
    reg = client.post("/api/v1/auth/register", json=payload)
    assert reg.status_code == 201, reg.text
    if reg.json().get("requires_verification"):
        out = capsys.readouterr().out
        otp = re.search(r"code=(\d{6})", out).group(1)
        assert client.post("/api/v1/auth/verify-otp", json={"identifier": email, "otp_code": otp}).status_code == 200
    login = client.post("/api/v1/auth/login", json={"identifier": email, "password": payload["password"]})
    assert login.status_code == 200
    return email, {"Authorization": f"Bearer {login.json()['access_token']}"}


def _cleanup_user(email: str):
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user:
            scans = db.scalars(select(CropDoctorScan).where(CropDoctorScan.user_id == user.id)).all()
            for s in scans:
                p = resolve_private_image_path(s.image_storage_key)
                if p.exists():
                    p.unlink(missing_ok=True)
            db.execute(delete(User).where(User.id == user.id))
            db.commit()


def test_crop_doctor_full_workflow_and_security(capsys):
    email_a, headers_a = _create_verified_user(capsys, "owner")
    email_b, headers_b = _create_verified_user(capsys, "other")

    try:
        # 1. Seeded diseases (11) & deficiencies (10) catalogs
        d_resp = client.get("/api/v1/crop-doctor/diseases", headers=headers_a)
        assert d_resp.status_code == 200
        assert len(d_resp.json()) == 11

        n_resp = client.get("/api/v1/crop-doctor/deficiencies", headers=headers_a)
        assert n_resp.status_code == 200
        assert len(n_resp.json()) == 10

        # 2. Invalid non-image upload rejected
        bad_file = client.post(
            "/api/v1/crop-doctor/analyze",
            files={"image": ("fake.jpg", b"this is not a real image", "image/jpeg")},
            headers=headers_a,
        )
        assert bad_file.status_code == 422

        # Tiny 16x16 image rejected
        tiny = client.post(
            "/api/v1/crop-doctor/analyze",
            files={"image": ("tiny.png", _make_sample_image("PNG", (16, 16)), "image/png")},
            headers=headers_a,
        )
        assert tiny.status_code == 422

        # 3. Scenario A — Nitrogen Deficiency
        nitro = client.post(
            "/api/v1/crop-doctor/analyze",
            files={"image": ("leaf.jpg", _make_sample_image("JPEG"), "image/jpeg")},
            data={"plant_type": "Wheat", "affected_part": "Leaf", "demo_scenario": "nitrogen_deficiency"},
            headers=headers_a,
        )
        assert nitro.status_code == 201, nitro.text
        n_data = nitro.json()
        assert n_data["condition_code"] == "nitrogen_deficiency"
        assert n_data["condition_category"] == "Nutrient Deficiency"
        assert "Demonstration Analysis" in n_data["disclaimer"]
        assert n_data["is_illustrative_score"] is True

        # 4. Scenario B — Magnesium Deficiency
        mg = client.post(
            "/api/v1/crop-doctor/analyze",
            files={"image": ("leaf.png", _make_sample_image("PNG"), "image/png")},
            data={"plant_type": "Tomato", "affected_part": "Leaf", "demo_scenario": "magnesium_deficiency"},
            headers=headers_a,
        )
        assert mg.status_code == 201
        assert mg.json()["condition_code"] == "magnesium_deficiency"
        assert mg.json()["condition_category"] == "Nutrient Deficiency"

        # 5. Scenario C — Early Blight (Plant Disease)
        blight = client.post(
            "/api/v1/crop-doctor/analyze",
            files={"image": ("tomato_leaf.jpg", _make_sample_image("JPEG"), "image/jpeg")},
            data={"plant_type": "Tomato", "affected_part": "Leaf", "demo_scenario": "early_blight"},
            headers=headers_a,
        )
        assert blight.status_code == 201
        b_data = blight.json()
        assert b_data["condition_code"] == "early_blight"
        assert b_data["condition_category"] == "Possible Fungal Disease"

        # 6. Scenario E — Arbitrary user image without demo scenario returns Unknown / Inconclusive (never random)
        arbitrary = client.post(
            "/api/v1/crop-doctor/analyze",
            files={"image": ("IMG_20261215.jpg", _make_sample_image("JPEG"), "image/jpeg")},
            data={"plant_type": "Cotton", "affected_part": "Leaf"},
            headers=headers_a,
        )
        assert arbitrary.status_code == 201
        arb_data = arbitrary.json()
        assert arb_data["condition_code"] == "unknown_condition"
        assert arb_data["confidence_score"] is None

        # 7. Save report in PostgreSQL & check scan history
        save_resp = client.post(
            "/api/v1/crop-doctor/reports",
            json={"report_id": b_data["id"], "user_notes": "Lower tomato leaves block B"},
            headers=headers_a,
        )
        assert save_resp.status_code == 200
        assert save_resp.json()["is_saved"] is True
        assert save_resp.json()["user_notes"] == "Lower tomato leaves block B"

        hist = client.get("/api/v1/crop-doctor/history", headers=headers_a)
        assert hist.status_code == 200
        assert len(hist.json()) == 4

        # 8. Private image streaming works for owner, blocked (404) for User B & unauthenticated (401)
        assert client.get(b_data["image_endpoint"]).status_code == 401
        assert client.get(b_data["image_endpoint"], headers=headers_b).status_code == 404
        img_resp = client.get(b_data["image_endpoint"], headers=headers_a)
        assert img_resp.status_code == 200
        assert img_resp.headers["content-type"] == "image/jpeg"

        # 9. Cross-user report access & delete rejected (404)
        assert client.get(f"/api/v1/crop-doctor/reports/{b_data['id']}", headers=headers_b).status_code == 404
        assert client.delete(f"/api/v1/crop-doctor/reports/{b_data['id']}", headers=headers_b).status_code == 404

        # 10. Owner delete removes DB record & stored image file
        del_resp = client.delete(f"/api/v1/crop-doctor/reports/{b_data['id']}", headers=headers_a)
        assert del_resp.status_code == 200
        assert client.get(f"/api/v1/crop-doctor/reports/{b_data['id']}", headers=headers_a).status_code == 404
        assert client.get(b_data["image_endpoint"], headers=headers_a).status_code == 404
    finally:
        _cleanup_user(email_a)
        _cleanup_user(email_b)
