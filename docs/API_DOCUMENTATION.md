# AeroGreen — REST API Documentation (`/api/v1`)

Interactive OpenAPI documentation is automatically served by FastAPI at:
- **Swagger UI:** `http://localhost:8000/docs`
- **ReDoc:** `http://localhost:8000/redoc`

All protected endpoints require `Authorization: Bearer <access_token>`.

---

## 1. System Endpoints

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Liveness probe returning service name and environment. |
| `GET` | `/ready` | Public | Readiness probe verifying PostgreSQL connectivity and PostGIS version. |

---

## 2. Authentication (`/api/v1/auth`)

| Method | Path | Auth | Request / Response Summary |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Registers a farmer account transactionally (`users`, `user_roles`, `farmer_profiles`, `user_preferences`, `user_consents`, `otp_challenges`). Assigns `farmer` role by default. Returns `201 Created` with verification notice. |
| `POST` | `/api/v1/auth/verify-otp` | Public | Verifies single-use 6-digit OTP (`identifier`, `otp_code`, `purpose`). Enforces expiration and max attempts; sets `is_verified=true`. |
| `POST` | `/api/v1/auth/resend-otp` | Public | Issues a fresh 6-digit OTP after cooldown (`60s`) while invalidating prior challenges. |
| `POST` | `/api/v1/auth/login` | Public | Verifies Argon2id password, enforces account lockout after 5 failed attempts, creates `user_sessions` row, returns `access_token`, `refresh_token`, `expires_at`, and `user`. |
| `POST` | `/api/v1/auth/refresh` | Public | Validates and **rotates** refresh token in `user_sessions`; old refresh token cannot be replayed. |
| `POST` | `/api/v1/auth/logout` | Bearer | Revokes current session in PostgreSQL (`revoked_at = now()`). |
| `POST` | `/api/v1/auth/forgot-password` | Public | Generates 6-digit recovery code (`password_reset_tokens`). Returns generic response to prevent account enumeration. |
| `POST` | `/api/v1/auth/reset-password` | Public | Validates recovery code, updates Argon2id hash, consumes token, and revokes all active sessions. |
| `GET` | `/api/v1/auth/me` | Bearer | Returns authenticated user object, roles, and farmer profile. |

---

## 3. Users & Dashboard

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users/me` | Bearer | Retrieve full profile. |
| `PATCH` | `/api/v1/users/me` | Bearer | Update full name, preferred language, province/district/tehsil/village, farming experience, management type, and crop interests. |
| `POST` | `/api/v1/users/me/change-password` | Bearer | Verify current password, update Argon2id hash, revoke other active sessions. |
| `GET` / `PATCH` | `/api/v1/users/me/preferences` | Bearer | Get or update language, preferred area unit (`acres`, `hectares`, `kanals`, `marlas`, `sqm`), and in-app notification toggles. |
| `GET` | `/api/v1/dashboard/summary` | Bearer | Returns DB-driven farm stats (total fields, total mapped area, active seasons, pending tasks, unread notifications), live Open-Meteo weather summary, crop health transparency status, recent fields, today's tasks, and recent analyses. |

---

## 4. GIS Geometry & Fields (`/api/v1/gis`, `/api/v1/fields`)

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/gis/validate-polygon` | Bearer | Validates GeoJSON Polygon (`[lng, lat]`, ≥3 distinct vertices, ring closure, bounds, no self-intersections via Shapely + PostGIS `ST_IsValid`). |
| `POST` | `/api/v1/gis/polygon-metrics` | Bearer | Authoritative PostGIS `ST_Area(geom::geography)`, `ST_Perimeter(geom::geography)`, `ST_Centroid`, `ST_PointOnSurface`, segment lengths, and Pakistan unit conversions (`acres`, `hectares`, `kanals`, `marlas`, `sqm`). |
| `GET` | `/api/v1/gis/search-location?q=` | Bearer | Searches cities, tehsils, and districts in Pakistan via OpenStreetMap Nominatim. |
| `POST` | `/api/v1/fields` | Bearer | Creates `parcels` row + initial `parcel_versions` (`v1`) PostGIS polygon + optional `analysis_id` link + in-app notification. Returns `201 Created`. |
| `GET` | `/api/v1/fields` | Bearer | Lists authenticated user's fields with optional `search`, `sort_by` (`name`/`area`/`created_at`), `sort_order`, and `include_archived`. |
| `GET` / `PATCH` / `DELETE` | `/api/v1/fields/{field_id}` | Bearer | Get, update metadata, or archive/hard-delete an owned field (strict `owner_id` check returns `404` for other users). |
| `POST` / `GET` | `/api/v1/fields/{field_id}/boundaries` | Bearer | Create a new immutable boundary version (`v2`, `v3`, ...) or list complete historical boundary versions. |
| `GET` | `/api/v1/fields/{field_id}/analyses` | Bearer | Retrieve all historical land & suitability analyses linked to the field. |

---

## 5. Land Intelligence, Weather, Crops, Tasks & Notifications

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/analytics/runs` | Bearer | Returns **HTTP 202 Accepted** immediately with PostGIS `geometry_metrics` and `run.id`, dispatching background land-cover, environmental, and crop suitability workers. Supports `run_synchronously=true` (`200 OK`) for automated testing. |
| `GET` | `/api/v1/analytics/runs/{run_id}` | Bearer | Polls persistent analysis run status (`queued`, `running`, `completed`, `partial`, `unavailable`, `failed`) and returns full land-cover, environmental, crop suitability, and data-quality payload. |
| `GET` | `/api/v1/weather/current` | Bearer | Live Open-Meteo current weather for `(lat, lng)`. |
| `GET` | `/api/v1/weather/forecast` | Bearer | Live Open-Meteo daily forecast (`1–14` days) for `(lat, lng)`. |
| `GET` | `/api/v1/crops` | Bearer | Lists the 12 seeded Pakistani crops with FAO EcoCrop / PARC requirement ranges. |
| `POST` / `GET` / `PATCH` | `/api/v1/crop-seasons` | Bearer | Create, list, and update crop seasons (enforcing `expected_harvest_date >= sowing_date`). |
| `POST` / `GET` / `PATCH` / `DELETE` | `/api/v1/tasks` | Bearer | Full CRUD task manager with status filtering (`pending`, `in_progress`, `completed`) and field linking. |
| `GET` | `/api/v1/notifications` | Bearer | Lists in-app notifications (`unread_only`, `limit`). |
| `PATCH` | `/api/v1/notifications/{notification_id}/read` | Bearer | Marks single notification read. |
| `POST` | `/api/v1/notifications/read-all` | Bearer | Marks all user notifications read. |

---

## 6. AI Crop Doctor Endpoints (`/api/v1/crop-doctor`)

> **Unified Backend Architecture Note:** Per the core specification prohibiting a separate Node.js backend server, all Crop Doctor endpoints, multipart validation, Pillow decoding/preprocessing, private image storage, and PostgreSQL persistence are implemented directly inside the Python FastAPI backend.

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/crop-doctor/analyze` | Bearer | Multipart image upload (`image`, optional `plant_type`, `affected_part`, `symptom_description`, dev-only `demo_scenario`). Validates JPEG/PNG via Pillow (max 8 MB, min 64×64), stores privately under UUID filename, runs modular disease/deficiency demonstration pipeline, persists scan + report in PostgreSQL. |
| `POST` | `/api/v1/crop-doctor/reports` | Bearer | Saves/bookmarks a report in PostgreSQL with optional `user_notes` and records an in-app notification. |
| `GET` | `/api/v1/crop-doctor/history` | Bearer | Lists authenticated user's persisted scan reports (`saved_only` optional). |
| `GET` | `/api/v1/crop-doctor/reports/{report_id}` | Bearer | Retrieves owner-only full report details (`404` for other users). |
| `DELETE` | `/api/v1/crop-doctor/reports/{report_id}` | Bearer | Deletes owner's report, scan record, and private image file on disk. |
| `GET` | `/api/v1/crop-doctor/scans/{scan_id}/image` | Bearer | Streams private uploaded plant image exclusively to its authenticated owner (never exposed publicly). |
| `GET` | `/api/v1/crop-doctor/diseases` | Bearer | Returns all 11 seeded plant diseases from PostgreSQL. |
| `GET` | `/api/v1/crop-doctor/deficiencies` | Bearer | Returns all 10 seeded nutrient deficiencies from PostgreSQL. |
