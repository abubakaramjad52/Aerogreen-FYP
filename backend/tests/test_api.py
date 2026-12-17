"""End-to-end backend integration tests running against live PostgreSQL + PostGIS."""
from datetime import date, datetime, timedelta, timezone
import re
import uuid

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import delete, select

from app.core.config import get_settings
from app.database.connection import SessionLocal
from app.main import app
from app.models.auth import OTPChallenge, User

client = TestClient(app)

# Verified Faisalabad agricultural plains rectangle (~10 hectares / ~24.7 acres)
AGRI_POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [73.0400, 31.4000],
            [73.0432, 31.4000],
            [73.0432, 31.4029],
            [73.0400, 31.4029],
            [73.0400, 31.4000],
        ]
    ],
}

# Verified Lahore central urban rectangle (triggers built-up detection)
URBAN_POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [74.3300, 31.5200],
            [74.3320, 31.5200],
            [74.3320, 31.5218],
            [74.3300, 31.5218],
            [74.3300, 31.5200],
        ]
    ],
}

# Self-intersecting bowtie polygon (must be rejected)
BOWTIE_POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [73.0400, 31.4000],
            [73.0430, 31.4030],
            [73.0430, 31.4000],
            [73.0400, 31.4030],
            [73.0400, 31.4000],
        ]
    ],
}

# Remote location outside demo reference zones for testing graceful offline/unavailable handling
REMOTE_OCEAN_POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [60.0000, 15.0000],
            [60.0020, 15.0000],
            [60.0020, 15.0020],
            [60.0000, 15.0020],
            [60.0000, 15.0000],
        ]
    ],
}


def _unique_user_payload(tag: str) -> dict:
    suffix = uuid.uuid4().hex[:8]
    digits = str(int(suffix, 16))[:7].zfill(7)
    return {
        "full_name": f"Farmer {tag}",
        "email": f"farmer_{tag}_{suffix}@aerogreen.pk",
        "phone": f"+92300{digits}",
        "password": "StrongPass123",
        "confirm_password": "StrongPass123",
        "preferred_language": "en",
        "province": "Punjab",
        "district": "Faisalabad",
        "tehsil_or_city": "Jaranwala",
        "village_or_locality": "Chak 109 GB",
        "farming_experience_years": 8,
        "farm_management_type": "Owner",
        "primary_crop_interests": ["Wheat", "Cotton"],
        "accept_terms": True,
        "accept_privacy": True,
        "accept_account_processing": True,
        "optional_data_sharing": False,
    }


def _register_verify_and_login(capsys, tag: str) -> tuple[dict, dict]:
    payload = _unique_user_payload(tag)
    reg = client.post("/api/v1/auth/register", json=payload)
    assert reg.status_code == 201, reg.text
    reg_data = reg.json()

    if reg_data.get("requires_verification"):
        captured = capsys.readouterr().out
        match = re.search(r"code=(\d{6})", captured)
        assert match is not None, f"Expected DEV console OTP in stdout, got: {captured}"
        otp_code = match.group(1)

        ver = client.post(
            "/api/v1/auth/verify-otp",
            json={"identifier": payload["email"], "otp_code": otp_code, "purpose": "account_verification"},
        )
        assert ver.status_code == 200, ver.text
        assert ver.json()["is_verified"] is True

    login = client.post(
        "/api/v1/auth/login",
        json={"identifier": payload["email"], "password": payload["password"], "remember_me": True},
    )
    assert login.status_code == 200, login.text
    return payload, login.json()


def _cleanup_user(email: str):
    from app.models.gis import Parcel

    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user is not None:
            db.execute(delete(Parcel).where(Parcel.owner_id == user.id))
            db.execute(delete(User).where(User.id == user.id))
            db.commit()


def test_health_and_readiness():
    h = client.get("/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"

    r = client.get("/ready")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "ready"
    assert data["database"] == "connected"
    assert "3." in data["postgis_version"]


def test_authentication_lifecycle_and_security(capsys):
    # Weak password rejected
    weak = _unique_user_payload("weak")
    weak["password"] = "abc"
    weak["confirm_password"] = "abc"
    assert client.post("/api/v1/auth/register", json=weak).status_code == 422

    # Mismatched password confirmation rejected
    mismatch = _unique_user_payload("mismatch")
    mismatch["confirm_password"] = "DifferentPass123"
    assert client.post("/api/v1/auth/register", json=mismatch).status_code == 422

    # Full registration -> OTP -> login -> refresh -> reset -> logout
    payload, tokens = _register_verify_and_login(capsys, "auth")
    try:
        headers = {"Authorization": f"Bearer {tokens['access_token']}"}

        # Duplicate email rejected
        dup = dict(payload)
        dup["phone"] = "+923119988776"
        assert client.post("/api/v1/auth/register", json=dup).status_code == 409

        # Wrong password rejected
        bad_login = client.post(
            "/api/v1/auth/login",
            json={"identifier": payload["email"], "password": "WrongPassword99"},
        )
        assert bad_login.status_code == 401

        # Protected /auth/me works with valid token and fails without token
        assert client.get("/api/v1/auth/me").status_code == 401
        me = client.get("/api/v1/auth/me", headers=headers)
        assert me.status_code == 200
        assert me.json()["email"] == payload["email"]
        assert me.json()["roles"] == ["farmer"]

        # Refresh token rotates tokens
        ref = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
        assert ref.status_code == 200
        new_tokens = ref.json()
        assert new_tokens["refresh_token"] != tokens["refresh_token"]

        # Replaying old refresh token fails after rotation
        replay = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
        assert replay.status_code == 401

        # Forgot & reset password flow
        fg = client.post("/api/v1/auth/forgot-password", json={"identifier": payload["email"]})
        assert fg.status_code == 200
        out = capsys.readouterr().out
        reset_match = re.search(r"recovery_code=(\d{6})", out)
        assert reset_match is not None
        reset_code = reset_match.group(1)

        rst = client.post(
            "/api/v1/auth/reset-password",
            json={
                "identifier": payload["email"],
                "recovery_code": reset_code,
                "new_password": "NewStrongPass456",
                "confirm_password": "NewStrongPass456",
            },
        )
        assert rst.status_code == 200

        # Old access token is revoked after password reset
        assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {new_tokens['access_token']}"}).status_code == 401

        # Login with new password succeeds, then logout revokes session
        login2 = client.post(
            "/api/v1/auth/login",
            json={"identifier": payload["email"], "password": "NewStrongPass456"},
        )
        assert login2.status_code == 200
        tok2 = login2.json()
        h2 = {"Authorization": f"Bearer {tok2['access_token']}"}
        assert client.post("/api/v1/auth/logout", json={"refresh_token": tok2["refresh_token"]}, headers=h2).status_code == 200
        assert client.get("/api/v1/auth/me", headers=h2).status_code == 401
    finally:
        _cleanup_user(payload["email"])


def test_otp_expiration_rejection(capsys):
    settings = get_settings()
    prev_require_otp = settings.require_otp_verification
    settings.require_otp_verification = True

    payload = _unique_user_payload("otpexp")
    try:
        reg = client.post("/api/v1/auth/register", json=payload)
        assert reg.status_code == 201
        out = capsys.readouterr().out
        otp_code = re.search(r"code=(\d{6})", out).group(1)

        with SessionLocal() as db:
            user = db.scalar(select(User).where(User.email == payload["email"]))
            challenge = db.scalar(select(OTPChallenge).where(OTPChallenge.user_id == user.id))
            challenge.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
            db.commit()

        ver = client.post(
            "/api/v1/auth/verify-otp",
            json={"identifier": payload["email"], "otp_code": otp_code},
        )
        assert ver.status_code == 400
        assert "expired" in ver.json()["detail"].lower()
    finally:
        settings.require_otp_verification = prev_require_otp
        _cleanup_user(payload["email"])


def test_gis_fields_versioning_analytics_and_cross_user_isolation(capsys):
    user_a, tokens_a = _register_verify_and_login(capsys, "usera")
    user_b, tokens_b = _register_verify_and_login(capsys, "userb")
    headers_a = {"Authorization": f"Bearer {tokens_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {tokens_b['access_token']}"}

    # Disable external HTTP calls during deterministic unit tests so tests never flake on third-party uptime
    settings = get_settings()
    prev_ext = settings.external_providers_enabled
    settings.external_providers_enabled = False

    try:
        # 1. Self-intersecting polygon rejected
        inv = client.post("/api/v1/gis/validate-polygon", json={"geometry": BOWTIE_POLYGON}, headers=headers_a)
        assert inv.status_code == 200
        assert inv.json()["is_valid"] is False

        # 2. Valid polygon metrics calculated via PostGIS geography
        metrics_resp = client.post("/api/v1/gis/polygon-metrics", json={"geometry": AGRI_POLYGON}, headers=headers_a)
        assert metrics_resp.status_code == 200, metrics_resp.text
        m = metrics_resp.json()
        assert m["is_valid"] is True
        assert m["vertex_count"] == 4
        assert 90_000 < m["area_sqm"] < 110_000  # ~9.8 hectares
        assert m["area_acres"] > 20
        assert m["area_kanals"] > 160
        assert m["area_marlas"] > 3200
        assert len(m["segment_lengths_m"]) == 4
        assert "PostGIS" in m["calculation_engine"]

        # 3. Run land & suitability analysis over Faisalabad agricultural zone (demo reference fallback)
        agri_run = client.post(
            "/api/v1/analytics/runs",
            json={"geometry": AGRI_POLYGON, "allow_demo_fallback": True, "run_synchronously": True},
            headers=headers_a,
        )
        assert agri_run.status_code == 200, agri_run.text
        agri_data = agri_run.json()
        assert agri_data["status"] == "completed"
        assert agri_data["constructed_area_detected"] is False
        assert agri_data["is_demonstration_data"] is True
        assert len(agri_data["crop_suitability"]) >= 10
        assert any(c["suitability_category"] == "Suitable" for c in agri_data["crop_suitability"])

        # 4. Run land & suitability analysis over Lahore urban zone -> built-up exclusion triggered
        urban_run = client.post(
            "/api/v1/analytics/runs",
            json={"geometry": URBAN_POLYGON, "allow_demo_fallback": True, "run_synchronously": True},
            headers=headers_a,
        )
        assert urban_run.status_code == 200, urban_run.text
        urban_data = urban_run.json()
        assert urban_data["constructed_area_detected"] is True
        assert urban_data["built_up_percentage"] >= 70.0
        assert all(c["suitability_category"] == "Unsuitable" for c in urban_data["crop_suitability"])

        # 5. Unavailable external data & outside demo zone -> Insufficient Data (no fabricated scores)
        remote_run = client.post(
            "/api/v1/analytics/runs",
            json={"geometry": REMOTE_OCEAN_POLYGON, "allow_demo_fallback": False, "run_synchronously": True},
            headers=headers_a,
        )
        assert remote_run.status_code == 200, remote_run.text
        remote_data = remote_run.json()
        assert remote_data["status"] == "unavailable"
        assert all(c["suitability_category"] == "Insufficient Data" for c in remote_data["crop_suitability"])
        assert all(c["preliminary_score"] is None for c in remote_data["crop_suitability"])

        # 6. Save field with linked analysis
        create_f = client.post(
            "/api/v1/fields",
            json={
                "name": "North Wheat Plot",
                "farm_name": "Chak 109 Farm",
                "province": "Punjab",
                "district": "Faisalabad",
                "current_crop": "Wheat",
                "irrigation_method": "Canal + Tubewell",
                "geometry": AGRI_POLYGON,
                "analysis_id": agri_data["id"],
            },
            headers=headers_a,
        )
        assert create_f.status_code == 201, create_f.text
        field = create_f.json()
        field_id = field["id"]
        assert field["current_version_number"] == 1
        assert field["latest_boundary"]["area_sqm"] == m["area_sqm"]

        # 7. Boundary versioning retains v1 while creating v2
        v2_polygon = {
            "type": "Polygon",
            "coordinates": [
                [
                    [73.0400, 31.4000],
                    [73.0440, 31.4000],
                    [73.0440, 31.4032],
                    [73.0400, 31.4032],
                    [73.0400, 31.4000],
                ]
            ],
        }
        ver_resp = client.post(
            f"/api/v1/fields/{field_id}/boundaries",
            json={"geometry": v2_polygon, "change_note": "Expanded eastern edge"},
            headers=headers_a,
        )
        assert ver_resp.status_code == 201, ver_resp.text
        assert ver_resp.json()["version_number"] == 2

        versions = client.get(f"/api/v1/fields/{field_id}/boundaries", headers=headers_a).json()
        assert len(versions) == 2
        assert versions[0]["version_number"] == 2 and versions[0]["is_current"] is True
        assert versions[1]["version_number"] == 1 and versions[1]["is_current"] is False

        # 8. Cross-user isolation: User B cannot view, edit, or delete User A's field or analysis
        assert client.get(f"/api/v1/fields/{field_id}", headers=headers_b).status_code == 404
        assert client.patch(f"/api/v1/fields/{field_id}", json={"name": "Hacked"}, headers=headers_b).status_code == 404
        assert client.delete(f"/api/v1/fields/{field_id}", headers=headers_b).status_code == 404
        assert client.get(f"/api/v1/analytics/runs/{agri_data['id']}", headers=headers_b).status_code == 404

        # 9. Crop Season + Task + Notification + Dashboard summary persistence
        season = client.post(
            "/api/v1/crop-seasons",
            json={
                "parcel_id": field_id,
                "crop_name": "Wheat",
                "season_name": "Rabi 2026-27",
                "sowing_date": date(2026, 11, 15).isoformat(),
                "expected_harvest_date": date(2027, 4, 20).isoformat(),
            },
            headers=headers_a,
        )
        assert season.status_code == 201, season.text

        task = client.post(
            "/api/v1/tasks",
            json={
                "title": "First crown-root irrigation",
                "parcel_id": field_id,
                "category": "irrigation",
                "priority": "high",
            },
            headers=headers_a,
        )
        assert task.status_code == 201, task.text
        task_id = task.json()["id"]
        assert client.get(f"/api/v1/tasks/{task_id}", headers=headers_b).status_code == 404

        dash = client.get("/api/v1/dashboard/summary?include_weather=false", headers=headers_a)
        assert dash.status_code == 200, dash.text
        stats = dash.json()["stats"]
        assert stats["total_fields"] == 1
        assert stats["active_seasons"] == 1
        assert stats["pending_tasks"] == 1
        assert stats["unread_notifications"] >= 3

        notifs = client.get("/api/v1/notifications", headers=headers_a)
        assert notifs.status_code == 200
        assert len(notifs.json()) >= 3
        assert client.post("/api/v1/notifications/read-all", headers=headers_a).status_code == 200
    finally:
        settings.external_providers_enabled = prev_ext
        _cleanup_user(user_a["email"])
        _cleanup_user(user_b["email"])
