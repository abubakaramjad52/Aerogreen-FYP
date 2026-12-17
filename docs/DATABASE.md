# AeroGreen — PostgreSQL & PostGIS Database Architecture

AeroGreen uses **PostgreSQL 18.3** with the **PostGIS 3.6.0** spatial extension and **Alembic** schema migrations (`backend/alembic/versions/38778d96fc69_initial_aerogreen_schema.py`). All primary keys are UUIDs (`uuid.uuid4`), all timestamps are timezone-aware (`TIMESTAMPTZ`), and relational integrity is enforced with foreign keys, unique constraints, and `CHECK` constraints.

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned_via
    users ||--o| farmer_profiles : owns
    users ||--o| user_preferences : configures
    users ||--o{ user_sessions : authenticates
    users ||--o{ otp_challenges : verifies
    users ||--o{ password_reset_tokens : recovers
    users ||--o{ user_consents : records
    users ||--o{ farms : owns
    users ||--o{ parcels : owns
    farms ||--o{ parcels : groups
    parcels ||--o{ parcel_versions : versions
    parcels ||--o{ field_analyses : analyzed_by
    parcel_versions ||--o{ field_analyses : snapshot_of
    field_analyses ||--o{ land_cover_results : contains
    field_analyses ||--o{ environmental_observations : records
    field_analyses ||--o{ crop_suitability_results : evaluates
    crops ||--o{ crop_requirements : defines
    crops ||--o{ crop_suitability_results : scored_for
    parcels ||--o{ crop_seasons : hosts
    crops ||--o{ crop_seasons : planted_with
    users ||--o{ tasks : manages
    parcels ||--o{ tasks : linked_to
    users ||--o{ notifications : receives
    users ||--o{ audit_logs : triggers
```

---

## 2. Table Catalog (22 Normalized Application Tables)

### A. Authentication & Users
| Table | Purpose | Key Constraints & Relations |
| :--- | :--- | :--- |
| `users` | Core account credentials & lockout state | PK `id (UUID)`, UNIQUE `email`, UNIQUE `phone`, Argon2id `password_hash`, CHECK `preferred_language IN ('en','ur')` |
| `roles` | Role catalog (`farmer`, `agronomist`, `admin`) | PK `id`, UNIQUE `name` |
| `user_roles` | Many-to-many user-role junction | FK `user_id -> users.id (CASCADE)`, FK `role_id -> roles.id (RESTRICT)`, UNIQUE `(user_id, role_id)` |
| `farmer_profiles` | Regional & agricultural profile metadata | 1:1 UNIQUE FK `user_id -> users.id`, CHECK `farming_experience_years BETWEEN 0 AND 90`, JSONB `primary_crop_interests` |
| `user_sessions` | Active JWT refresh sessions | FK `user_id -> users.id`, UNIQUE `refresh_token_hash` (HMAC-SHA256), `expires_at`, `revoked_at` |
| `otp_challenges` | Single-use 6-digit OTP challenges | FK `user_id -> users.id`, `code_hash`, `attempts`, `max_attempts`, `expires_at`, `consumed_at` |
| `password_reset_tokens` | Single-use password recovery codes | FK `user_id -> users.id`, UNIQUE `token_hash`, `attempts`, `expires_at`, `used_at` |
| `user_consents` | Auditable legal & optional data consents | FK `user_id -> users.id`, CHECK `consent_type`, `policy_version`, `granted_at` |

### B. GIS & Agricultural Fields
| Table | Purpose | Key Constraints & Relations |
| :--- | :--- | :--- |
| `farms` | Optional logical farm grouping | FK `owner_id -> users.id` |
| `parcels` | Farmer-owned agricultural fields | FK `owner_id -> users.id`, FK `farm_id -> farms.id (SET NULL)`, CHECK `status IN ('active','archived')`, `current_version_number` |
| `parcel_versions` | **Immutable boundary version history** | FK `parcel_id -> parcels.id (CASCADE)`, FK `created_by -> users.id (RESTRICT)`, UNIQUE `(parcel_id, version_number)`, PostGIS `geom geometry(Polygon, 4326)`, **GiST index `idx_parcel_versions_geom`**, `area_sqm`, `area_hectares`, `area_acres`, `area_kanals`, `area_marlas`, `perimeter_m`, `centroid_lat/lng`, JSONB `bbox_json` & `segment_lengths_m` |
| `field_analyses` | Persistent land/crop analysis job records | FK `user_id`, FK `parcel_id (SET NULL)`, FK `parcel_version_id (SET NULL)`, PostGIS `input_geom geometry(Polygon, 4326)` with **GiST index**, `status`, `stage_status`, `geometry_metrics`, `constructed_area_detected`, `built_up_percentage`, `is_demonstration_data`, `data_quality` |
| `land_cover_results` | Per-class land-cover breakdown | FK `analysis_id -> field_analyses.id (CASCADE)`, CHECK `percentage BETWEEN 0 AND 100`, `area_sqm`, `source_dataset`, `spatial_resolution_m` |
| `environmental_observations` | Soil, DEM elevation/slope, & weather evidence | FK `analysis_id -> field_analyses.id (CASCADE)`, CHECK `observation_type`, `depth_interval`, `source_name`, `limitations`, `is_available` |

### C. Crop Management
| Table | Purpose | Key Constraints & Relations |
| :--- | :--- | :--- |
| `crops` | Pakistani crop catalog (12 seeded crops) | UNIQUE `code`, `name_en`, `name_ur`, `category`, `growing_season` |
| `crop_requirements` | FAO EcoCrop / PARC agronomic thresholds | FK `crop_id -> crops.id (CASCADE)`, temp min/opt/max, pH min/opt/max, JSONB `suitable_soil_textures`, `max_slope_deg`, `reference_source`, `rule_version` |
| `crop_suitability_results` | Preliminary suitability outputs per analysis | FK `analysis_id (CASCADE)`, FK `crop_id (RESTRICT)`, CHECK `suitability_category`, nullable `preliminary_score`, JSONB `supporting_factors`, `limiting_factors`, `missing_information` |
| `crop_seasons` | Farmer planting & harvest tracking | FK `user_id`, FK `parcel_id`, FK `crop_id`, CHECK `expected_harvest_date >= sowing_date` |

### D. Application Operations
| Table | Purpose | Key Constraints & Relations |
| :--- | :--- | :--- |
| `tasks` | Field & farm task scheduler | FK `user_id`, optional FK `parcel_id`, CHECK `category`, `priority`, `status`, composite index `(user_id, status, due_date)` |
| `notifications` | Database-backed in-app notifications | FK `user_id`, `is_read`, `read_at`, composite index `(user_id, is_read, created_at)` |
| `user_preferences` | Language, area unit, notification toggles | 1:1 UNIQUE FK `user_id -> users.id`, CHECK `area_unit` |
| `audit_logs` | Security & domain operation audit trail | FK `user_id (SET NULL)`, `action`, `entity_type`, `entity_id`, `ip_address`, JSONB `details` |

---

## 3. Spatial Data Architecture & Normalization

- **Coordinate Reference System (CRS):** Geometries are stored in **SRID 4326 (WGS84 latitude/longitude)** for GeoJSON interoperability. Real-world area and perimeter are NEVER calculated in flat degrees; PostGIS casts geometries to `geography` (`ST_Area(geom::geography)`, `ST_Perimeter(geom::geography)`) for ellipsoidal meter-accurate results, and Overpass land-cover intersections dynamically project to the parcel's local **UTM zone** via PyProj.
- **GiST Spatial Indexing:** Both `parcel_versions.geom` and `field_analyses.input_geom` use PostgreSQL Generalized Search Tree (`USING gist`) indexes, enabling sub-millisecond bounding-box spatial lookups (`ST_Intersects`).
- **Boundary Versioning:** Editing a field boundary inserts a new row into `parcel_versions` with `version_number = current + 1` and marks prior rows `is_current = false`. Historical `field_analyses` rows stay linked to the exact `parcel_version_id` used when the analysis ran.
- **Third Normal Form (3NF):** User identity (`users`), farmer location attributes (`farmer_profiles`), preferences (`user_preferences`), roles (`roles` / `user_roles`), parcels (`parcels`), immutable geometries (`parcel_versions`), and reference crop rules (`crops` / `crop_requirements`) are cleanly separated without transitive dependencies.
