-- AeroGreen AI Crop Doctor Module — PostgreSQL Schema Reference (Migration 008)
-- Applied via Alembic in backend/alembic/versions/ (this SQL reference mirrors the exact DDL).

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS plant_diseases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(60) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    pathogen_type VARCHAR(40) NOT NULL CHECK (pathogen_type IN ('fungal', 'oomycete', 'bacterial', 'viral', 'soilborne_fungal')),
    scientific_name VARCHAR(160),
    short_description TEXT NOT NULL,
    affected_crops JSONB NOT NULL DEFAULT '[]'::jsonb,
    affected_parts JSONB NOT NULL DEFAULT '[]'::jsonb,
    symptoms JSONB NOT NULL DEFAULT '[]'::jsonb,
    causes JSONB NOT NULL DEFAULT '[]'::jsonb,
    recommended_next_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    preventive_guidance JSONB NOT NULL DEFAULT '[]'::jsonb,
    image_key VARCHAR(80) NOT NULL DEFAULT 'early_blight',
    reference_source VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nutrient_deficiencies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(60) NOT NULL UNIQUE,
    nutrient_symbol VARCHAR(12) NOT NULL,
    name VARCHAR(120) NOT NULL,
    mobility_class VARCHAR(40) NOT NULL CHECK (mobility_class IN ('mobile', 'immobile', 'partially_mobile')),
    short_description TEXT NOT NULL,
    primary_leaf_zone VARCHAR(100) NOT NULL,
    symptoms JSONB NOT NULL DEFAULT '[]'::jsonb,
    causes JSONB NOT NULL DEFAULT '[]'::jsonb,
    recommended_next_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    preventive_guidance JSONB NOT NULL DEFAULT '[]'::jsonb,
    image_key VARCHAR(80) NOT NULL DEFAULT 'nitrogen_deficiency',
    reference_source VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crop_doctor_scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    image_storage_key VARCHAR(255) NOT NULL UNIQUE,
    original_filename VARCHAR(255),
    mime_type VARCHAR(40) NOT NULL,
    file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes > 0),
    image_width INTEGER,
    image_height INTEGER,
    plant_type VARCHAR(80),
    affected_part VARCHAR(40) CHECK (affected_part IS NULL OR affected_part IN ('Leaf', 'Stem', 'Fruit', 'Flower', 'Whole Plant')),
    symptom_description TEXT,
    analysis_mode VARCHAR(30) NOT NULL DEFAULT 'demonstration' CHECK (analysis_mode IN ('demonstration', 'ml_model')),
    demo_scenario VARCHAR(60),
    status VARCHAR(30) NOT NULL DEFAULT 'completed',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_crop_doctor_scans_user_id ON crop_doctor_scans(user_id);

CREATE TABLE IF NOT EXISTS crop_doctor_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scan_id UUID NOT NULL REFERENCES crop_doctor_scans(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plant_type VARCHAR(80),
    affected_part VARCHAR(40),
    condition_code VARCHAR(60) NOT NULL,
    condition_name VARCHAR(140) NOT NULL,
    condition_category VARCHAR(60) NOT NULL,
    alternative_conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
    confidence_score DOUBLE PRECISION CHECK (confidence_score IS NULL OR (confidence_score >= 0 AND confidence_score <= 100)),
    is_illustrative_score BOOLEAN NOT NULL DEFAULT TRUE,
    severity VARCHAR(40),
    visible_symptoms JSONB NOT NULL DEFAULT '[]'::jsonb,
    possible_causes JSONB NOT NULL DEFAULT '[]'::jsonb,
    recommended_next_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    preventive_guidance JSONB NOT NULL DEFAULT '[]'::jsonb,
    analysis_mode VARCHAR(30) NOT NULL DEFAULT 'demonstration' CHECK (analysis_mode IN ('demonstration', 'ml_model')),
    analysis_method VARCHAR(160) NOT NULL,
    model_version VARCHAR(60),
    data_source VARCHAR(200) NOT NULL,
    disclaimer TEXT NOT NULL,
    is_saved BOOLEAN NOT NULL DEFAULT FALSE,
    user_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_crop_doctor_reports_user_created ON crop_doctor_reports(user_id, created_at DESC);
