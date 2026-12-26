from types import SimpleNamespace
from app.gis.plan_rules import apply_inputs, plan_factors
from app.schemas.analytics import AnalysisRunCreateRequest, CropConditions
from pydantic import ValidationError

BASE = dict(month="Nov", season="Rabi", water="Medium", hours=6, soil="Loam", ph=6.5)

def test_inputs():
    assert AnalysisRunCreateRequest(geometry={}).crop_conditions is None
    c = CropConditions(**BASE).model_dump()
    assert apply_inputs({}, c) == {"soil_ph": 6.5, "soil_texture": "Loam"}
    assert apply_inputs({"soil_ph": 7}, dict(c, ph=None, soil="Unknown")) == {"soil_ph": 7}
    for patch in (dict(hours=25), dict(ph=-1), dict(water="invalid"), dict(month="Foo")):
        try:
            CropConditions(**{**BASE, **patch})
        except ValidationError:
            continue
        raise AssertionError(patch)

def test_factors():
    req = SimpleNamespace(water_requirement="moderate", growing_season="Rabi (November to April)")
    def score(code, **extra):
        a,b=plan_factors(code, req, {**BASE, **extra}, [], [], [])
        return a/b
    assert score("wheat") > score("wheat", water="Low")
    assert score("wheat") > score("wheat", month="Jun")
    assert score("wheat") > score("wheat", season="Kharif")
    assert score("wheat") == score("wheat", hours=2)
    assert score("okra") > score("okra", hours=2)
