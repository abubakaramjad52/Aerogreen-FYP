-- AeroGreen AI Crop Doctor — Reference Plant Conditions Seed Summary
-- Canonical Python idempotent seeder: backend/app/database/seed_crop_doctor.py
-- Run via: cd backend && PYTHONPATH=. .venv/bin/python -m app.database.seed_crop_doctor
--
-- Seeded Plant Diseases (11):
--   early_blight, late_blight, leaf_spot, powdery_mildew, downy_mildew,
--   leaf_rust, bacterial_spot, anthracnose, mosaic_virus, fusarium_wilt, root_rot
--
-- Seeded Nutrient Deficiencies (10):
--   nitrogen_deficiency (N), phosphorus_deficiency (P), potassium_deficiency (K),
--   magnesium_deficiency (Mg), calcium_deficiency (Ca), iron_deficiency (Fe),
--   zinc_deficiency (Zn), sulfur_deficiency (S), boron_deficiency (B), manganese_deficiency (Mn)

SELECT
    (SELECT COUNT(*) FROM plant_diseases) AS total_plant_diseases,
    (SELECT COUNT(*) FROM nutrient_deficiencies) AS total_nutrient_deficiencies;
