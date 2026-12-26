import unittest
from datetime import datetime, timezone
from types import SimpleNamespace as Obj
from uuid import uuid4
from app.schemas.analytics import CropConditions
from app.services.scenarios import compare
from app.gis.plan_rules import plan_factors

def make_run():
    ob = Obj(is_available=True, model_dump=lambda: dict(parameter_key="temperature_c",value_numeric=0,value_text=None))
    return Obj(id=uuid4(), parcel_id=None, stage_status={"land_cover":"completed"},
        land_cover=[], data_quality={"valid_land_cover_pct":90}, built_up_percentage=0,
        crop_conditions=CropConditions(month="Nov",season="Rabi",water="Medium",hours=6),
        crop_suitability=[], environmental_observations=[ob],geometry_metrics={},
        is_demonstration_data=True, status="partial",created_at=datetime.now(timezone.utc))

class TestComparison(unittest.TestCase):
    def test_frozen_conditions(self):
        run=make_run()
        calls=[]
        def score(land,env,c):
            calls.append((land,env,c))
            val,w=plan_factors("wheat",Obj(water_requirement="moderate",growing_season="Rabi"),c,[],[],[])
            return [dict(crop_id="1", crop_name="Wheat", preliminary_score=val/w, suitability_category="Suitable",
                         reasoning="",supporting_factors=[],limiting_factors=[],missing_information=[],rule_version="plan-v1")]
        alt=run.crop_conditions.model_copy(update={"water":"Low"})
        result=compare(run,alt,score)
        self.assertLess(result["rows"][0]["delta"],0)
        self.assertEqual(run.crop_conditions.water,"Medium")
        self.assertEqual(calls[0][:2],calls[1][:2])
        self.assertEqual(calls[0][1]["summary_values"]["temperature_c"],0)
        self.assertTrue(result["demo"])
        self.assertEqual(result["status"],"partial")

    def test_rank_changes_and_missing_scores(self):
        run=make_run()
        def score(land,env,c):
            pairs=[("A",90),("B",60),("C",None)] if c["water"]=="Medium" else [("B",75),("A",65),("C",None)]
            return [dict(crop_id=k,crop_name=k,preliminary_score=v,suitability_category="test",
                    reasoning="",supporting_factors=[],limiting_factors=[],missing_information=[],rule_version="test") for k,v in pairs]
        rows=compare(run,run.crop_conditions.model_copy(update={"water":"Low"}),score)["rows"]
        self.assertEqual((rows[0]["old_rank"],rows[0]["rank"],rows[0]["delta"]),(2,1,15))
        self.assertIsNone(rows[-1]["delta"])
        self.assertIsNone(rows[-1]["rank"])
        self.assertEqual(compare(run,run.crop_conditions,score)["rows"][0]["delta"],0)
