# AeroGreen — System Architecture

## 1. High-Level System Architecture

```mermaid
flowchart LR
    RN["React Native Mobile App<br/>(JS/JSX, React Navigation v7,<br/>Axios, Keychain, RN Maps)"] -->|REST JSON + Bearer JWT| API["FastAPI Backend<br/>(Python 3.13, SQLAlchemy,<br/>Shapely, PyProj, GeoAlchemy2)"]
    API -->|SQL + PostGIS Spatial SQL| PG[("PostgreSQL 18 + PostGIS 3.6<br/>(22 Normalized Tables + GiST)")]
    API -->|Weather & DEM 90m| OM["Open-Meteo API"]
    API -->|Modelled Soil 250m| SG["ISRIC SoilGrids v2.0"]
    API -->|Land-Use & Buildings| OSM["OpenStreetMap Overpass / Nominatim"]
    RN -->|Map Tiles| TILES["OSM / Esri World Imagery / OpenTopoMap"]
```

### Architectural Principles
1. **Strict Client–Server Boundary:** The mobile app never connects directly to PostgreSQL or holds server secrets. All database persistence, password hashing, spatial validation, and external data queries execute on the Python backend.
2. **Modular Separation:**
   - **Frontend (`src/`):** Screens render UI; `services/` encapsulate Axios HTTP calls; `context/` manages authentication, language, and theme; `hooks/` encapsulate GPS, polygon draft persistence, fields, and weather; `utils/` handle GeoJSON conversion and secure Keychain token storage.
   - **Backend (`backend/app/`):** Divided into `core/` (config & Argon2id/JWT security), `database/` (engine, Base, seed), `models/` (SQLAlchemy + GeoAlchemy2), `schemas/` (Pydantic v2), `services/` (transactional business logic), `gis/` (geometry & external providers), and `routers/` (`/api/v1/` endpoints).

---

## 2. Navigation Hierarchy

`App.jsx` remains minimal and mounts a single `NavigationContainer` inside `src/navigations/index.js`.

```mermaid
flowchart TD
    APP["App.jsx<br/>(GestureHandlerRootView, SafeAreaProvider,<br/>ThemeProvider, LanguageProvider, AuthProvider)"] --> ROOT["RootNavigation<br/>(src/navigations/index.js)"]
    ROOT -->|isInitializing = true| SPLASH["SplashScreen"]
    ROOT -->|Unauthenticated| AUTH["AuthStack<br/>Welcome · Login · Signup · OTP ·<br/>Forgot/Reset · ProfileSetup · Language · Consent"]
    ROOT -->|Authenticated| MAIN["MainStack"]
    MAIN --> DRAWER["MainDrawer (18 Menu Items)"]
    MAIN --> OVERLAYS["Profile · EditProfile · Settings ·<br/>Notifications · HelpStack · Privacy · About"]
    DRAWER --> TABS["Custom 5-Tab BottomTabNavigator"]
    TABS --> T1["HomeStack<br/>Home · Weather · CropHealth · Notifications"]
    TABS --> T2["FieldsStack<br/>MyFields · FieldDetails · EditField · AddSeason"]
    TABS --> T3["MapStack (Central Elevated Button)<br/>MapScreen · PolygonAnalytics ·<br/>LandAnalysis · CropSuitability · SaveField"]
    TABS --> T4["TasksStack<br/>Tasks · AddTask · TaskDetails"]
    TABS --> T5["ServicesStack<br/>Services · ServiceDetails"]
```

- **Protected Routing:** Authenticated screens are unmounted whenever `isAuthenticated === false`, preventing unauthenticated deep-link or hardware back access.
- **Draft Preservation:** `usePolygon` keeps unsaved drawing vertices in a persistent draft store so switching tabs does not discard active field boundaries.

---

## 3. Authentication & Token Refresh Flow

```mermaid
sequenceDiagram
    participant App as Mobile App (Axios + Keychain)
    participant API as FastAPI Auth Router
    participant DB as PostgreSQL

    App->>API: POST /api/v1/auth/register
    API->>DB: Tx: Insert user (Argon2id), farmer role, profile, consents, hashed OTP
    API-->>App: 201 Created (requires_verification=true)
    App->>API: POST /api/v1/auth/verify-otp (6-digit code)
    API->>DB: Verify HMAC-SHA256 hash, expiry, attempts; set is_verified=true
    App->>API: POST /api/v1/auth/login
    API->>DB: Verify Argon2id password, create UserSession (hashed refresh token)
    API-->>App: access_token (30m) + refresh_token (14d)
    App->>App: Store tokens in Android Keystore / iOS Keychain
    Note over App,API: On HTTP 401 expiry, Axios interceptor queues concurrent requests
    App->>API: POST /api/v1/auth/refresh
    API->>DB: Validate session, rotate refresh_token hash
    API-->>App: New access_token + rotated refresh_token
```

---

## 4. GIS Polygon & Land Intelligence Flow

1. **Drawing & Coordinate Normalization:** User taps map corners in `{ latitude, longitude }` format. `coordsToGeoJsonPolygon` converts vertices to RFC 7946 GeoJSON `[longitude, latitude]` with a closed outer ring.
2. **Validation & Immediate Metrics:** Backend validates topology via Shapely + PostGIS (`ST_IsValid`) and computes authoritative WGS84 geography metrics (`ST_Area(geom::geography)`, `ST_Perimeter(geom::geography)`, `ST_Centroid`, `ST_PointOnSurface`, plus geodesic segment lengths via PyProj).
3. **Persistent Async Analysis Job:** `POST /api/v1/analytics/runs` immediately returns **HTTP 202 Accepted** containing `geometry_metrics` and a persistent `field_analyses.id`, while dispatching background processing:
   - **Land-Cover Stage:** Queries OpenStreetMap Overpass building & land-use geometries, reprojects to local UTM zone via PyProj, and calculates exact intersection areas. Triggers constructed-area warnings and mixed-use breakdown.
   - **Environmental Stage:** Queries ISRIC SoilGrids v2.0 (250m modelled pH, sand/silt/clay -> USDA texture, organic carbon), Open-Meteo Copernicus DEM (90m elevation + geodesic slope), and Open-Meteo weather concurrently.
   - **Crop Suitability Stage:** Evaluates 12 seeded Pakistani crops from PostgreSQL (`crops` + `crop_requirements`) applying hard built-up exclusions and documented preliminary weights without inventing missing values.
4. **Polling & Persistence:** Mobile app polls `GET /api/v1/analytics/runs/{run_id}` until completion, then displays all 6 analytical sections and allows linking the analysis to a saved PostGIS `Parcel` + `ParcelVersion`.
