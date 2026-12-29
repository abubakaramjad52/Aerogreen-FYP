"""Offline tests. No live database, remote calls or checkpoint deserialization."""
from datetime import datetime, timezone
from io import BytesIO
import os
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, Mock
from uuid import uuid4

from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image
import pytest

from app.routers import crop_doctor as route
from app.services import image_processing, leaf_candidate as candidate


@pytest.fixture
def api(monkeypatch, tmp_path):
    settings = SimpleNamespace(app_env="test", is_production=False, leaf_candidate_archive="test.zip")
    db = Mock()

    def assign_id(row):
        row.id = uuid4()
        row.created_at = datetime.now(timezone.utc)

    db.add.side_effect = assign_id
    monkeypatch.setattr(route, "get_settings", lambda: settings)
    monkeypatch.setattr(route, "record_audit_log", Mock())
    monkeypatch.setattr(image_processing, "UPLOAD_ROOT", tmp_path)
    app = FastAPI()
    app.include_router(route.router)
    app.dependency_overrides[route.get_db] = lambda: db
    app.dependency_overrides[route.get_current_user] = lambda: SimpleNamespace(id=uuid4())
    buf = BytesIO()
    Image.effect_noise((300, 300), 40).convert("RGB").save(buf, "PNG")
    with TestClient(app) as client:
        def post(**fields):
            data = {"plant_type": "Tomato", "affected_part": "Leaf", **fields}
            return client.post("/crop-doctor/analyze", data=data,
                               files={"image": ("leaf.png", buf.getvalue(), "image/png")})
        yield post, settings, db


def test_pilot_default(api, monkeypatch):
    post, _, _ = api
    monkeypatch.setattr(candidate, "predict", Mock(side_effect=AssertionError))
    response = post()
    assert response.status_code == 201
    assert response.json()["confidence_score"] is not None
    candidate.predict.assert_not_called()


def test_guards(api, tmp_path):
    post, settings, db = api
    assert post(model="other").status_code == 422
    for fields in ({"plant_type": ""}, {"plant_type": "Rice"}, {"affected_part": "Stem"},
                   {"demo_scenario": "healthy"}):
        assert post(model="candidate_01", **fields).status_code == 422
    settings.app_env = "production"
    assert post(model="candidate_01").status_code == 403
    settings.app_env = "test"
    settings.leaf_candidate_archive = None
    assert post(model="candidate_01").status_code == 403
    assert not list(tmp_path.iterdir())
    db.add.assert_not_called()


@pytest.fixture
def fake_archive(monkeypatch):
    labels = ["Apple___healthy", "Tomato___Late_blight", "Pepper,_bell___healthy"]
    config = dict(labels=labels + ["unused"] * 35, threshold=.6, dataset="fixture")
    monkeypatch.setattr(candidate, "read_archive", lambda path: (config, b""))


def test_missing_runtime_cleans_up(api, fake_archive, tmp_path, monkeypatch):
    post, _, db = api
    monkeypatch.setitem(sys.modules, "torch", None)
    assert post(model="candidate_01").status_code == 503
    assert not list(tmp_path.iterdir())
    db.add.assert_not_called()


def test_correction_preserves_global_ranking(api, fake_archive, monkeypatch):
    post, _, db = api
    scores = [.7, .1, .2] + [0.] * 35
    monkeypatch.setattr(candidate, "probabilities", lambda image, weights: scores)
    first = post(model="candidate_01").json()
    assert first["condition_name"].startswith("Crop mismatch")
    assert first["model_version"] == candidate.VERSION
    assert "uncalibrated" in first["disclaimer"]
    assert [p["crop"] for p in first["alternative_conditions"]] == ["Apple", "Bell pepper", "Tomato"]
    corrected = post(model="candidate_01", plant_type="Apple").json()
    assert corrected["condition_code"] == "candidate_match"
    assert corrected["alternative_conditions"] == first["alternative_conditions"]
    assert corrected["id"] != first["id"]
    assert db.add.call_args_list[1].args[0].plant_type == "Tomato"
    scores[:3] = [.5, .3, .2]
    assert post(model="candidate_01", plant_type="Apple").json()["condition_code"] == "candidate_review"


def test_quality():
    warnings = " ".join(candidate.quality_warnings(Image.new("RGB", (100, 128))))
    assert all(word in warnings for word in ("resolution", "dark", "blurry"))
    assert "bright" in " ".join(candidate.quality_warnings(Image.new("RGB", (300, 300), "white")))
    assert not candidate.quality_warnings(Image.effect_noise((300, 300), 40))


def test_reject_modified_archive(tmp_path):
    path = tmp_path / "bad.zip"
    path.write_bytes(b"not the pinned archive")
    with pytest.raises(ValueError, match="Unexpected candidate archive"):
        candidate.read_archive(path)


def test_pinned_archive():
    path = os.getenv("LEAF_CANDIDATE_ARCHIVE")
    if not path:
        pytest.skip("Local candidate archive not configured")
    config, _ = candidate.read_archive(Path(path))
    assert len(set(config["labels"])) == 38
    assert config["architecture"] == "torchvision.efficientnet_b0"
    assert (config["resize"], config["input_size"]) == (256, 224)
    assert config["mean"] == [0.485, 0.456, 0.406]
    assert config["std"] == [0.229, 0.224, 0.225]


def test_runtime_contract(monkeypatch):
    torch = MagicMock()
    models = MagicMock()
    monkeypatch.setitem(sys.modules, "torch", torch)
    monkeypatch.setitem(sys.modules, "torchvision", MagicMock())
    monkeypatch.setitem(sys.modules, "torchvision.models", models)
    image = Image.new("RGB", (320, 256))
    candidate.probabilities(image, b"fixture")
    torch.load.assert_called_once()
    assert torch.load.call_args.kwargs == {"map_location": "cpu", "weights_only": True}
    models.efficientnet_b0.assert_called_once_with(weights=None, num_classes=38)
    model = models.efficientnet_b0.return_value
    model.load_state_dict.assert_called_once_with(torch.load.return_value["net"], strict=True)
    model.eval.assert_called_once_with()
    torch.inference_mode.assert_called_once_with()
    preset = models.EfficientNet_B0_Weights.IMAGENET1K_V1.transforms
    preset.assert_called_once_with()
    preset.return_value.assert_called_once_with(image)
    model.assert_called_once_with(preset.return_value.return_value.unsqueeze.return_value)
