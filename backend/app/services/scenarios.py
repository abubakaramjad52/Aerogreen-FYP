"""Pure comparison functions. All alternatives use the original environmental snapshot."""
from app.schemas.analytics import CropConditions

def snapshot(run):
    obs = [o.model_dump() for o in run.environmental_observations if o.is_available]
    values = {o["parameter_key"]: o["value_numeric"] if o["value_numeric"] is not None
              else o["value_text"] for o in obs}
    land = dict(status=run.stage_status.get("land_cover"),
                valid_coverage_pct=run.data_quality.get("valid_land_cover_pct"),
                built_up_percentage=run.built_up_percentage,
                source_dataset=next((l.source_dataset for l in run.land_cover), None))
    return land, dict(summary_values=values, observations=obs)

def compare(run, plan: CropConditions, score):
    base = run.crop_conditions.model_dump()
    proposed = plan.model_dump()
    land, env = snapshot(run)
    # Both use today's rules. Historical reports stay intact even if the catalog changed.
    old = score(land, env, base)
    new = score(land, env, proposed)
    original = {x["crop_id"]: (i, x) for i, x in enumerate(old, 1)}
    saved = {x.crop_id: x.preliminary_score for x in run.crop_suitability}
    rows = []
    for i, x in enumerate(new, 1):
        key = x["crop_id"]
        rank, y = original[key]
        before, after = y["preliminary_score"], x["preliminary_score"]
        rows.append(dict(crop_id=str(key), name=x["crop_name"], before=before, after=after,
            old_rank=rank if before is not None else None, rank=i if after is not None else None,
            delta=None if before is None or after is None else round(after-before, 1),
            category=x["suitability_category"], old_category=y["suitability_category"],
            reasoning=x["reasoning"], supporting=x["supporting_factors"], limiting=x["limiting_factors"],
            missing=x["missing_information"], rule_version=x["rule_version"]))
    return dict(analysis_id=str(run.id), plot_id=str(run.parcel_id) if run.parcel_id else None,
        area_sqm=run.geometry_metrics.get("area_sqm"), baseline=base, proposed=proposed,
        baseline_updated=saved != {x["crop_id"]:x["preliminary_score"] for x in old},
        demo=run.is_demonstration_data, status=run.status, observed_at=run.created_at.isoformat(), rows=rows)
