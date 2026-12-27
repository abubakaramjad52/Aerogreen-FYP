from app.services.garden_care import alerts, indoor_plan, indoor_week
from app.services.water_plan import KC
from app.services.plant_fit import assess


def test_alerts():
    w = dict(low=[0, 8, 0], high=[15, 30, 43], dates=["a", "b", "c"])
    assert set(alerts(w, "initial")) == {"a", "b"}
    assert set(alerts(w, "mid")) == {"a"}
    assert "High heat" in alerts(dict(w, high=[35, 30, 30]), "mid")["a"]


def test_room():
    w = indoor_week(300)
    assert len(set(w["dates"])) == 7
    assert all(d["litres"] is None for d in indoor_plan(w, "mid")["days"])


def test_catalog():
    assert KC["carrot"] == (70, 105, 95)
    assert KC["turnip"] == (50, 110, 95)
    assert KC["radish"] == (70, 90, 85)
    assert KC["beet"] == (50, 105, 95)


def test_rank():
    rule = dict(low_f=60, high_f=80, season="cool", spacing_inches=6, min_sun=6)
    rows = [dict(rule, name=k, code=k) for k in ["beet", "radish"]]
    g = dict(
        unit="m",
        length=1,
        width=1,
        method="bed",
        water="high",
        sunlight=6,
        experience="beginner",
    )
    week = dict(highs=[22] * 7, lows=[12] * 7)
    assert assess(g, week, rows)[0]["code"] == "radish"
    assert all(r["status"] == "wait" for r in assess(dict(g, sunlight=2), week, rows))
