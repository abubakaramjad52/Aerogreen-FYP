# AeroGreen — FYP 40% Evaluation & Viva Defense Guide

## 1. Project Introduction & Problem Statement

Small- and medium-scale farmers in Pakistan frequently lack accessible tools to accurately measure irregular agricultural land parcels, verify land-cover suitability before leasing or cultivating, track crop seasons, and organize seasonal field tasks. Generic mapping apps do not report Pakistani revenue units (Kanals and Marlas), do not store versioned spatial boundaries, and do not connect spatial parcel geometry to transparent soil and crop suitability rules.

**Proposed Solution:** AeroGreen is a full-stack smart agriculture mobile platform combining a React Native CLI mobile client, a modular Python FastAPI backend, and a PostgreSQL/PostGIS spatial database.

---

## 2. Technology Justification (Viva Ready)

- **Why React Native CLI (instead of Expo)?** Gives full control over native Android Gradle configuration, native mapping (`react-native-maps`), Android Keystore (`react-native-keychain`), and GPS permissions without managed-workflow restrictions.
- **Why Python FastAPI (instead of Node.js) for the backend?** Python is the dominant ecosystem for geospatial science (`Shapely`, `PyProj`, `GeoAlchemy2`) and future ML/satellite processing (Sentinel-2 NDVI). FastAPI adds native async I/O, Pydantic validation, and automatic Swagger/OpenAPI docs.
- **Why PostgreSQL + PostGIS (instead of MongoDB or Firebase)?** Relational foreign keys and transactions enforce strict user/farm/parcel/version integrity, while PostGIS provides industry-standard `ST_Area(geom::geography)`, `ST_IsValid`, `ST_Centroid`, and GiST spatial indexing directly inside the database.
- **Why Argon2id + Rotating JWT Refresh Tokens + Keychain?** Argon2id resists GPU cracking; short-lived access tokens + rotated refresh tokens stored in Android Keystore / iOS Keychain prevent plaintext token theft and replay attacks.

---

## 3. Step-by-Step Live Evaluation Demonstration Sequence

Start PostgreSQL, FastAPI (`uvicorn app.main:app --host 0.0.0.0 --port 8000`), and the Android app (`npm run android`) before the panel arrives.

1. **Launch & Branded Splash:** Open AeroGreen → Splash screen initializes session securely via Keychain → routes to Welcome screen.
2. **Registration & PostgreSQL Persistence:** Tap *Create Account* → complete Account, Farmer Profile (Punjab / Faisalabad), and Required Consents → tap *Register Account*.
3. **OTP Verification:** Show the 6-digit code printed in the FastAPI dev console → enter all 6 digits on the OTP screen → verify account.
4. **Database Check #1:** Run in `psql`:
   ```sql
   SELECT id, full_name, email, is_verified, created_at FROM users ORDER BY created_at DESC LIMIT 3;
   ```
5. **Login & Personalized Dashboard:** Log in → observe Home screen with farmer's actual name, live Open-Meteo weather, database-driven farm stats (`0 Fields`, `0 ac`), honest Crop Health status, and Quick Actions.
6. **Navigation Showcase:** Open the left custom Drawer (18 items + user profile header) and cycle through all 5 bottom tabs (`Home | Fields | Central MAP | Tasks | Services`).
7. **Interactive GIS Map:** Press the central elevated green **Map** button → toggle Satellite, Hybrid, Standard, and Terrain layers → press GPS crosshair button to show runtime location permission handling.
8. **Agricultural Land Polygon Demo (Faisalabad):** Tap layer icon → jump to **Faisalabad Cropland** → tap *Draw Polygon* → mark 4 corners → test Undo/Redo/vertex drag → tap *Finish & Analyze*.
9. **Polygon Analytics & Crop Suitability:** Inspect PostGIS area in Acres, Hectares, Kanals, Marlas, m², perimeter, centroid, expandable vertices, SVG Land Composition chart, Environmental evidence (SoilGrids + Copernicus DEM + Open-Meteo), and Preliminary Crop Suitability (Wheat, Maize, etc. with clear reasoning & limitations).
10. **Save Field & PostGIS Verification:** Tap *Save Field to PostgreSQL* → name it "North Wheat Plot" → save. Verify in `psql`:
    ```sql
    SELECT p.name, pv.version_number, pv.area_acres, pv.area_kanals, ST_AsText(pv.geom)
    FROM parcels p JOIN parcel_versions pv ON pv.parcel_id = p.id;
    ```
11. **Updated Dashboard & My Fields:** Return to Home → show stats updated (`1 Field`, mapped acres) → open *My Fields* → open *Field Details* → demonstrate Boundary Version History and Crop Season creation.
12. **Constructed Area Detection Demo (Lahore Built-Up):** Return to Map → jump to **Lahore Built-Up** → draw a polygon over urban buildings → tap *Finish & Analyze* → demonstrate prominent red Constructed-Area Warning and hard `Unsuitable` crop exclusion.
13. **Tasks & Notifications:** Open *Tasks* tab → create an Irrigation task linked to "North Wheat Plot" → toggle status → open *Notifications* to show database-persisted events.
14. **AI Crop Doctor Demonstration (4th Primary Module):**
    - From the Home dashboard (showing the 4 primary module cards: *Location-Based Suitability*, *Kitchen Gardening*, *Mandi Rates*, and *AI Crop Doctor*), tap **AI Crop Doctor**.
    - Demonstrate native Camera capture & Gallery selection (`react-native-image-picker`), horizontal reference cards (11 plant diseases & 10 nutrient deficiencies from PostgreSQL), and the **Evaluation Reference Samples** (Scenarios A–D) or arbitrary user upload (Scenario E — Inconclusive).
    - Run **Scenario A (Nitrogen Deficiency)**, **Scenario B (Magnesium Deficiency)**, **Scenario C (Early Blight)**, and an **arbitrary photo (Inconclusive)** — pointing out the clear `"Demonstration Analysis — Not a verified AI diagnosis"` notice and Pillow backend validation.
    - Tap **Save Report to PostgreSQL**, open **Scan History**, restart the app, and show persisted scan reports + owner-protected private images.
    - Verify in `psql`:
      ```sql
      SELECT id, condition_name, condition_category, analysis_mode, is_saved, created_at
      FROM crop_doctor_reports ORDER BY created_at DESC LIMIT 5;
      ```
15. **Session Persistence on Restart:** Close and relaunch the app → Splash screen restores session from Keychain directly into Home with all saved fields, tasks, and Crop Doctor reports intact.
16. **Swagger API Documentation:** Open `http://localhost:8000/docs` in browser to display live versioned `/api/v1/` endpoints including `/api/v1/crop-doctor/*`.

---

## 4. Likely Viva Questions & Concise Technical Answers

**Q1: Why can't you calculate polygon area directly from latitude and longitude degrees?**
A: Because longitude degrees shrink toward the poles (`cos(latitude)`). Computing area in flat degrees produces distorted, non-metric numbers. AeroGreen casts WGS84 geometries to PostGIS `geography` (`ST_Area(geom::geography)`) for ellipsoidal square meters, and uses local UTM projection via PyProj for vector intersections.

**Q2: What Kanal/Marla standard did you use and why document it?**
A: Pakistan's agricultural revenue standard (`1 Acre = 8 Kanals = 160 Marlas`, `1 Marla = 272.25 sq ft = 25.2929 m²`). Urban housing societies sometimes use a 225 sq ft Marla, so documenting the exact conversion factor avoids confusion.

**Q3: How do you prevent data loss when a farmer edits a field boundary?**
A: `parcels` stores metadata while `parcel_versions` stores immutable PostGIS polygons (`v1`, `v2`, ...). Editing a boundary marks the previous version `is_current = false` and inserts a new row, keeping every historical `field_analyses` record tied to the exact boundary version it analyzed.

**Q4: How does AeroGreen handle missing soil or satellite data?**
A: AeroGreen distinguishes modelled estimates, observed weather, demonstration samples, and unavailable data. Missing inputs are never replaced with zeros or random numbers; if fewer than 2 core criteria are available, the suitability engine outputs `Insufficient Data` with `preliminary_score = null`.

**Q5: How do you ensure User A cannot access or delete User B's fields?**
A: Every protected query filters by `owner_id == current_user.id` (derived exclusively from the cryptographically verified JWT + non-revoked `user_sessions` record). Our pytest suite explicitly verifies that cross-user field, analysis, and task requests return HTTP 404.

---

## 5. Future Development Roadmap (40% → 100%)
- Sentinel-2 multispectral NDVI/NDRE time-series crop health pipeline.
- Production SMS/Email gateway for OTP & FCM/APNs push notifications.
- Evapotranspiration-based irrigation advisory and laboratory soil-test PDF upload.
- Verified marketplace, machinery booking, and agronomist consultation workflows.
