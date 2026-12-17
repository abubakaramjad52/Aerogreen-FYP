# AeroGreen — Smart Agriculture Platform (FYP 40% Evaluation Milestone)

AeroGreen is a full-stack smart agriculture mobile platform engineered for Pakistani farmers using **React Native CLI (JavaScript/JSX)**, **Python FastAPI**, **PostgreSQL 18**, and **PostGIS 3.6**.

> **Documentation Transparency Notice:** The four external Word/PDF reference documents listed in the prompt (`AeroGreen User Manual`, `AeroGreen-20-components.docx`, `Aerogreen.docx`, and `AeroGreen Mobile App Technical Proposal`) were not present inside the repository directory during implementation. All implemented features strictly follow the authoritative requirements in the development specification without inventing contents of missing files.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Mobile Frontend** | React Native Community CLI `0.89.0`, React `19.3.0`, JavaScript/JSX (no Expo, no TypeScript), React Navigation v7 (Native Stack, Drawer, Custom 5-Tab Bottom Bar), Context API, Axios, React Hook Form + Zod, `react-native-maps`, `@react-native-community/geolocation`, `react-native-keychain`, `react-native-svg` + `lucide-react-native` |
| **Backend API** | Python 3.13, FastAPI, Uvicorn, SQLAlchemy 2.x, Pydantic v2, Psycopg v3, Alembic, Argon2id (`argon2-cffi`), PyJWT, GeoAlchemy2, Shapely, PyProj, HTTPX |
| **Spatial Database** | PostgreSQL 18.3 + PostGIS 3.6.0 (`geometry(Polygon, 4326)`, GiST spatial indexes, WGS84 geography metric calculations) |
| **External Data Providers** | Open-Meteo Forecast API (CC-BY-4.0), Open-Meteo Elevation / Copernicus DEM 90m, ISRIC SoilGrids v2.0 (250m modelled soil grid), OpenStreetMap Overpass & Nominatim (ODbL), Esri World Imagery & OSM tiles |

---

## Prerequisites

- **Node.js** `>= 22.11.0` (verified on `v22.19.0`) & **npm** (`10.9.3`)
- **Python** `3.13` (recommended for prebuilt `pyproj` binary wheel)
- **PostgreSQL 18** with **PostGIS 3.6** extension installed (`/Library/PostgreSQL/18` on macOS)
- **Java JDK 17** & **Android Studio / Android SDK** (`ANDROID_HOME` configured)

---

## 1. PostgreSQL & PostGIS Setup

### Option A — Local Project PostgreSQL Cluster (macOS, no sudo required)
```bash
# Initialize cluster (first time only)
/Library/PostgreSQL/18/bin/initdb -D backend/.pgdata -U postgres --auth=trust --encoding=UTF8 --locale=en_US.UTF-8

# Start PostgreSQL on port 5432
/Library/PostgreSQL/18/bin/pg_ctl -D backend/.pgdata -l backend/.pgdata/postgres.log -o "-p 5432 -k /tmp" start

# Create database and enable PostGIS
/Library/PostgreSQL/18/bin/createdb -h localhost -p 5432 -U postgres aerogreen
/Library/PostgreSQL/18/bin/psql -h localhost -p 5432 -U postgres -d aerogreen -c "CREATE EXTENSION IF NOT EXISTS postgis;"
```

### Option B — System PostgreSQL Service
Create a database named `aerogreen`, enable PostGIS (`CREATE EXTENSION IF NOT EXISTS postgis;`), and update `DATABASE_URL` in `backend/.env`.

---

## 2. Backend Setup (FastAPI + Alembic)

```bash
cd backend
python3.13 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Copy environment template and review secrets
cp .env.example .env

# Run Alembic migrations (creates all 22 normalized tables + PostGIS GiST indexes)
alembic upgrade head

# Seed default roles and 12 Pakistani crops + FAO/PARC thresholds
PYTHONPATH=. python -m app.database.seed

# Start FastAPI server (reachable by emulator & LAN devices on port 8000)
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- **Swagger UI:** `http://localhost:8000/docs`
- **ReDoc:** `http://localhost:8000/redoc`
- **Health / Readiness:** `http://localhost:8000/health` and `http://localhost:8000/ready`

### Development OTP Delivery
When `APP_ENV=development` and `DEV_OTP_CONSOLE_ENABLED=true`, 6-digit account verification and password reset codes are printed directly in the `uvicorn` terminal window:
```text
[AeroGreen DEV OTP] purpose=account_verification user=farmer@example.com code=482913 expires_in=10m
```
This mechanism is strictly disabled whenever `APP_ENV=production`.

---

## 3. Mobile Frontend Setup (React Native CLI)

```bash
# From repository root
npm install

# Start Metro bundler
npm start

# In a second terminal — run on Android Emulator or connected Android device
npm run android
```

### Android Emulator vs Physical Device Networking
- **Android Emulator:** Automatically defaults to `http://10.0.2.2:8000/api/v1` (reaches host machine `localhost:8000`). Debug builds enable Android cleartext HTTP exclusively for local development; release builds enforce HTTPS.
- **iOS Simulator:** Automatically defaults to `http://127.0.0.1:8000/api/v1`.
- **Physical Android Device:** Run `adb reverse tcp:8000 tcp:8000` (or set your computer's LAN IP such as `http://192.168.1.15:8000/api/v1` inside **Settings → Developer Backend Server URL**).

### Native Permissions (Android & iOS)
- **Android (`android/app/src/main/AndroidManifest.xml`):** Configured with `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `CAMERA`, `READ_MEDIA_IMAGES`, and `READ_EXTERNAL_STORAGE` (`maxSdkVersion="32"`).
- **iOS (`ios/AeroGreenfyp/Info.plist`):** Configured with `NSLocationWhenInUseUsageDescription`, `NSCameraUsageDescription`, and `NSPhotoLibraryUsageDescription`.

### Optional Google Maps API Key
`MapScreen` uses open tile layers (OpenStreetMap Standard, Esri World Imagery Satellite, Esri Reference Labels Hybrid, OpenTopoMap Terrain) over `react-native-maps` so map layers render immediately without requiring a paid key. To enable native Google Maps base tiles, add the following line to `android/local.properties`:
```properties
GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
```

---

## 4. Running Automated Tests

### Backend Integration Tests (Live PostgreSQL + PostGIS)
```bash
cd backend
.venv/bin/pytest -v
```
Tests cover health/PostGIS readiness, registration/OTP/login/refresh-rotation/logout/password-reset, OTP expiration, polygon validation & self-intersection rejection, PostGIS area/perimeter calculations, boundary versioning, land/crop analysis (agricultural, built-up, and unavailable states), cross-user data isolation, crop seasons, tasks, notifications, and dashboard totals.

### Frontend Unit Tests (Jest)
```bash
npm test -- --watchAll=false
```

---

## 5. Known Limitations (40% Evaluation Scope)

- **NDVI / Satellite Crop Health:** Marked as *Pending Integration*; synthetic NDVI readings are never generated.
- **Live SMS/Email OTP Provider:** Local evaluation uses the development-only backend console delivery; SMTP/SMS provider credentials are required for production.
- **Push Notifications (FCM/APNs):** Database-backed in-app notifications are fully functional; push notifications are not configured yet.
- **Support Ticketing & Partner Services:** Marketplace, Machinery Booking, Irrigation Advisory, Agronomist Advisory, and live support ticketing are transparently marked as *Planned* without simulated transactions.
- **Modelled Soil & Reference Land Cover:** SoilGrids 250m values are modelled estimates (not lab tests). When live Overpass/SoilGrids APIs are unreachable inside evaluation zones (Faisalabad Cropland / Lahore Urban), AeroGreen clearly tags fallback records as **Demonstration Data**.

---

## 6. Project Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [PostgreSQL & PostGIS Database Schema](docs/DATABASE.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)
- [FYP Evaluation & Viva Guide](docs/EVALUATION_GUIDE.md)
- [Requirements Traceability & Implementation Status](docs/IMPLEMENTATION_STATUS.md)
