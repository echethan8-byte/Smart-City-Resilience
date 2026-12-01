# PRJ-20 Smart City Resilience – Backend (FastAPI)

Urban heat / resilience analysis API for **Delhi**, **Bengaluru** and **Pune**.

## Run (Windows PowerShell or Linux/macOS)
```
cd PRJ20_Smart_City_Resilience
python -m venv .venv ; .venv\Scripts\Activate.ps1      # Linux: source .venv/bin/activate
pip install -r backend\requirements.txt
copy .env.example .env                                  # then edit SECRET_KEY / ADMIN_PASSWORD
cd backend
uvicorn main:app --reload
```
Web dashboard: http://localhost:8000/ (login page; served by the API from `frontend/`) · API docs: http://localhost:8000/docs  · Login with the admin user from `.env` (Authorize button). Run tests: `cd backend; python -m pytest`.

## City boundaries
| City | Status |
|---|---|
| Delhi | `data/raw/city_boundaries/delhi/Delhi_Boundary.shp` (loaded) |
| Bengaluru | `data/raw/city_boundaries/bengaluru/Bengaluru_Boundary.shp` (loaded; single dissolved polygon) |
| Pune | `data/raw/city_boundaries/pune/PUNE.shp` (loaded) |

## Data source
Until real feature files are downloaded, responses use a **deterministic synthetic demo dataset**
generated inside the real boundaries (`data_source: "synthetic_demo"`). Results are NOT observations.

The project is configured for Google Earth Engine project `paytm-509107`. To use real Landsat 8/9
surface-reflectance and land-surface-temperature data:

1. Enable the Earth Engine API for the project and grant your Google account the
   `Service Usage Consumer` role on `paytm-509107`.
2. Authenticate locally (do not put a private key in this repository):
   ```
   earthengine authenticate
   ```
3. From the project root, export the three city datasets:
   ```
   python scripts\download_data.py --city delhi
   python scripts\download_data.py --city bengaluru
   python scripts\download_data.py --city pune
   ```

The exporter writes `data/features/<city>_features.csv` with `cell_id,year,lat,lon,ndvi,ndbi,ndwi,lst`.
The API switches each city automatically to `data_source: "observed"` when its file exists.
The current exporter produces seasonal composites for the configured analysis years; it is not
minute-by-minute imagery.

If your account can run Earth Engine in the Code Editor but the local Earth Engine API project
does not have Service Usage permission, use `scripts/code_editor_export.js` instead. In the Code
Editor, select an Earth Engine-enabled Cloud project you are authorized to use; the boundary assets
can remain public:

1. Open the script in the Earth Engine Code Editor and run it. It queues one Drive CSV export per
   city for 2015-2024, sampled at 1.5 km, with stable cell IDs and the feature columns the app
   requires.
2. In the Code Editor's **Tasks** tab, run all three exports. Download the resulting CSV files from
   the `PRJ20_GEE_Results` folder in Google Drive.
3. Place them in `data/features/` as `bengaluru_features.csv`, `delhi_features.csv`, and
   `pune_features.csv`, respectively, then restart the API. Cities with files use observed data;
   cities without them continue using synthetic demo data.
The local exporter uses a 0.015° (~1.6 km) grid with ids `<first 3 letters of city>-<5 digits>`.
The Code Editor fallback samples a fixed 1.5 km grid and uses coordinate-based stable ids.

## Endpoints (`/api/v1`, JWT required except `/auth/*` and `/health`)
Auth `/auth/register|login|me` · Cities `/cities`, `/cities/{id}/boundary` · Satellite `/satellite/sources`, `/{city}/coverage` ·
Indices `/indices/definitions`, `/{city}`, `/{city}/{index}/series` · Spatial `/spatial/{city}/layer|hotspots|statistics|green-space|lulc|urban-heat` ·
Time series `/timeseries/{city}/annual|trend|change|forecast` · ML `/ml/models|train|predict|scenario`, `/ml/{city}/performance|clusters` ·
Vulnerability `/vulnerability/{city}`, `/map`, `/top` · Policy `/policy/interventions`, `/interventions/{id}/evaluate` ·
Reports `POST /reports`, `GET /reports`, `/reports/{id}/download` (html/json/csv) · Dashboard `/dashboard/compare`, `/{city}/overview|insights`.

## Methods & caveats
* Hotspots: Getis-Ord Gi* (8-NN); global Moran's I with permutation p-value.
* Vulnerability: relative quintile index of exposure (LST, SUHI), sensitivity (NDBI) and adaptive capacity (NDVI, NDWI); weights in `config.yaml`. No population weighting yet.
* ML: RF / gradient-boosting LST regression on NDVI/NDBI/NDWI, temporal hold-out; scenarios are associations, not causal. XGBoost falls back to sklearn if not installed. LSTM is not implemented.
* Policy: 1:1 nearest-neighbour matching + DiD. `policy_analysis/intervention_database.csv` holds ILLUSTRATIVE sample rows – replace with real programmes.
* Default admin password is `admin123` – change it before any deployment.

## Frontend (`frontend/`)
Static pages based on your Stitch designs, served by FastAPI at `/app/*` (no separate server or build step). `js/common.js` = API client/auth/charts/maps,
`js/shell.js` = header + sidebar, `js/<page>.js` = one page each (overview, spatial, timeseries, ml, policy, reports, insights).
`login.html` uses the real JWT login/sign-up; `workflow.html` is the original static flow diagram with working navigation.
Tailwind CSS, Chart.js, Leaflet and Font Awesome are vendored in `assets/vendor/` (works offline; map tiles + Google fonts need internet).
If you add new Tailwind classes, rebuild `assets/vendor/tailwind.css` (`npx tailwindcss@3 -c tailwind.config.js -i in.css -o frontend/assets/vendor/tailwind.css`).
Original mockup screenshots + DESIGN.md are in `frontend/assets/design/`. Not in the designs / not built: Hyderabad, season selector, Sentinel-2 10 m,
LULC accuracy assessment and LSTM panels (the backend has no data for them).
