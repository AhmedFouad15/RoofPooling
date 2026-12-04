# Roof Pooling — GIW26 Geospatial Innovation Hackathon (Track 2)

> **Carpooling for urban sunlight:** A 3D geospatial optimization & Energy-as-a-Service (EaaS) platform that pools Greater Cairo's unshaded rooftops with an optimally sited shared LFP battery hub—at any scale from 1 house or 3 neighboring houses to a full compound or city district.

---

## Team & Overlapping Role Structure

| Workstream | Lead (Owner) | Contributors (Support) |
| :--- | :--- | :--- |
| **1. Geospatial & Data Pipeline** | **Abdullah Saad** | Carlos Emad, Mark Fahim |
| **2. Solar & Battery Optimization** | **Mark Fahim** | Ahmed Fouad |
| **3. 3D UI/UX & Interactive Prototype** | **Shahed Saad Alhaj** | Ahmed Fouad |
| **4. Market Validation & Outreach** | **Carlos Emad** | Abdullah Saad |
| **5. Business Model, Financials & Video Direction** | **Ahmed Fouad** | Mark Fahim, Shahed Saad Alhaj |

---

## Repository Structure

```text
roof-pooling-giw26/
├── docs/
│   ├── pdfs/                       # Publication-ready PDFs (Role 1 & Role 2 Technical Reports & Manuals, Pitch, Financial Report, Data Guide, Outreach, Execution Plan)
│   ├── figures/                    # Verified 300-DPI Esri satellite overlays, Role 1 DEM/clutter charts & Role 2 solar/BESS/IEC siting charts (`role2_fig1..4.png`)
│   ├── source_md/                  # Editable Markdown sources (Role 1 & Role 2 Reports/Manuals, Role 5 Master Notes & 5:35 Video Playbook)
│   └── hackathon_guidelines/       # Official GIW26 Guidelines & QGIS 3D Shapefile guides
├── scripts/
│   ├── role1_extract_gba_3d.py     # Clips Official GlobalBuildingAtlas (1.shp) & HTTP 206 Range fetches 1.dbf
│   ├── role1_verify_layers.py      # Overture 2026-11-18.0, Sentinel-2 L2A STAC, Copernicus DEM & OSM corridor audits
│   ├── role1_generate_figures.py   # Renders Esri Z16/Z18 satellite ground-truth & height/slope analytics
│   ├── role2_solar_stage1.py       # Live 8,760h PVGIS v5.3 fetch, Spencer geometry, Faiman thermal & 108-ray cKDTree shading
│   ├── role2_bess_stage2.py        # 8,760h Water-Filling LFP EMS, 0-1,000 kWh sweep, constrained Weber hub & IEC 60364 cable audit
│   ├── role2_generate_figures.py   # Renders 300-DPI Role 2 Vanilla Cream & Cherry Cola solar/BESS/siting figures
│   ├── build_pilot_geojson.py      # Ingests Role 2 multi-season shading, BESS dispatch & IEC cable metrics -> app/data/scenarios.json
│   ├── audit_real_pilot.py         # Real Al Dyar Compound (490 kWp) & 5th Settlement financial audit
│   ├── calc_financials.py          # Multi-scale & EaaS SPV financial comparison model
│   └── calc_startup_pl.py          # 3-Year Platform P&L projection (SaaS + EPC Design + EaaS)
├── src/                            # React + TypeScript dashboard, Role 2 tabs & verified embedded fallbacks
├── server.ts                       # Express + Vite middleware + Role 2 API (port 3000)
├── app/
│   ├── index.html                  # Standalone 3D MapLibre + Deck.gl dashboard (works offline via file://, Winter/Summer shading, Custom Pool, 24h chart)
│   └── data/
│       ├── scenarios.json          # Pre-computed 5-scale New Cairo scenarios (2,160.6 KB)
│       └── scenarios.js            # Offline file:// fallback bundle for double-clicking app/index.html
└── data/
    ├── role1_geospatial/           # Clipped Official GBA 3D GeoJSONs (WGS84 & EPSG:32636), OSM roads/zones & DEM/STAC audits
    ├── role2_optimization/         # Live 8,760h PVGIS CSV (540.4 KB), Stage 1/2 JSON audits & 5-scale scored GeoJSON packages
    └── pilot_new_cairo/            # Live empirical PVGIS v5.3, NASA POWER & OpenStreetMap pilot data
```

---

## Key Verified Pilot Numbers (New Cairo)

* **PVGIS v5.3 (`PVGIS-SARAH3`, `30.005° N, 31.465° E`, 26° tilt):** `1,876.77 kWh/kWp/yr` (`2,230.36 kWh/m²/yr` GHI)
* **NASA POWER Climatology (25-yr):** `21.82 °C` annual mean, `45.49 °C` extreme peak (Jun 2024) — driving liquid-cooled LFP BESS specs
* **Official 3D Massing (`GlobalBuildingAtlas 1.shp / 1.dbf`):** `12,779` raw (`9,361` habitable `H >= 2.5 m, A >= 40 m²`) buildings in the New Cairo Pilot BBox with `100.0%` real LoD1 height completeness — vs. `0.0%` (`0 / 9,869`) real heights in Overture Maps `2026-11-18.0` and `0.0%` in OpenStreetMap
* **Al Dyar Compound Upgrade (`OSM way 251573210`):** Official GBA uncovers **`894` habitable buildings (`204,415.9 m²` footprint, mean `6.59 m`)** vs. only `123` buildings (`31,865.4 m²`) mapped in OSM, plus `42,230.5 m` intersecting compound roads (`85,525.5 m` corridor extract) and `39,059.0 m²` open utility/garden/parking zones across sites
* **Copernicus DEM & Sentinel-2 L2A Verification:** `100.0%` of sampled DEM terrain grid points lie `<= 5.0°` slope (`0.65°–3.35°` across full 128.4 ha Al Dyar; `0.42°–3.39°` in 5th Settlement), backed by `5` cloud-free `< 5%` Sentinel-2 scenes on MGRS tile `36RUU` (latest `2026-12-03` at `2.98%` cloud)
* **Role 2 8,760h Solar Physics & 108-Ray 3D Shading (`scripts/role2_solar_stage1.py`):**
  * Live PVGIS v5.3 `2023` hourly fetch (`pvgis_new_cairo_hourly_2023.csv`, `1,835.12 kWh/kWp` scaled by `1.02269` to `1,876.77 kWh/kWp/yr` SARAH3); Spencer solar elevation validated across `4,085` sunlit hours (`> 5°`) with **`MAE = 0.1384°` / `RMSE = 0.1703°`** vs PVGIS `H_sun`
  * Faiman cell temperature reaches `68.24 °C` in `2023` (`5.68%` annual thermal loss) and `70.05 °C` (`-15.77%` derate) under `45.49 °C` extreme peak
  * 108-ray (`12 mo x 9 hr`) irradiance-weighted `cKDTree` (`r = 85 m`, 22% diffuse sky) scores all `894` Al Dyar roofs (winter max `34.97%` vs summer `9.54%`, annual max `15.97%`, P90 `height_var` `18.41%`) and `597` 5th Settlement 3-Block roofs (annual max `13.42%`, P90 `17.23%`)
* **IEC-Verified Compact Al Dyar Cluster & Shared LFP Hub (`493.2 kWp / 490 kWh` — `< 500 kW` Law No. 87/2015 license-exempt):**
  * **Spatially Compact Host Pool (`select_compact_al_dyar_cluster`):** `26` clean Al Dyar hosts within a `140.1 m` radius (`493.2 kWp`) wired to constrained street-centerline Weber LFP hub `(30.019327° N, 31.471492° E)` (`295.0 m ASL` exact Copernicus DEM, `1.69°` slope, `0.0 m` road offset, `15.37 m` polygon clearance)
  * **Water-Filling 8,760h Smart EMS (`scripts/role2_bess_stage2.py`):** `925,525 kWh/yr` PV (`1,150,000 kWh/yr` load), **`SCR 65.10%`**, **`-25.1%` evening peak kW shave** (`444.9 -> 333.3 kW`, `0.0 kWh` AC/DC conservation residual), **`0` BMS-derated hours** (`T_cell <= 28.6 °C` '23 / `29.6 °C` ext., `308.5 EFC/yr` DC, `18.0 yr` life vs `163` derated hrs / `54.0 °C` ext. / `10.1 yr` life for air-cooled), `509.0 tCO₂/yr` full compound (`331.38 tCO₂/yr` Phase-1 zero-export)
  * **IEC 60364-5-52 Cable Optimization & Multi-Scale Diversity:** Cuts conductor run `72.7%` (`2,762.6 m` vs `10,118.9 m` scattered baseline) across `1,243.2 m` shared street trench (`XLPE Al 4x35 mm²`), achieving **`max ΔV = 2.46%` (PASS vs `4.75%` FAIL)**, `0.81%` `I²R` loss, and `1,277,710 EGP` cabling (`-89.9%`); `10_cluster` captures **`-25.6%` diversity peak gain** & `-20%` shared storage sizing (`150 -> 120 kWh`)
  * **Pareto & Financial Benchmark (`490 kWh` Knee w/ Full IEC Cabling):** Total CAPEX **`14.55M EGP`** (`$269,521`); evening peak shave saturates above `490 kWh`, delivering **`16.96%` Full-Compound EaaS IRR** and **`6.61-yr` payback** (`9.87%` conservative Phase-1 zero-export IRR; `2.95 hrs` evening critical backup)

---

## Quick Start (Role 1, Role 2 Optimization Pipelines & 3D Prototype)

1. **Run the interactive 3D prototype + Role 2 backend:**

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The Express server serves the Vite/React dashboard, the verified scenario data, and the Role 2 compute API from one process. Use `npm run build` for a production bundle, then set `NODE_ENV=production` before `npm start` to serve `dist/`.

2. **Regenerate Role 1 Verification Layers & Role 2 Solar/BESS Optimization:**

```bash
python -u scripts/role1_verify_layers.py
python -u scripts/role1_generate_figures.py
python -u scripts/role2_solar_stage1.py
python -u scripts/role2_bess_stage2.py
python -u scripts/role2_generate_figures.py
python -u scripts/build_pilot_geojson.py
```
*(Run `python -u scripts/role1_extract_gba_3d.py` when refreshing clipped extracts from the Greater Cairo `1.shp` / `1.dbf` archive; see [Role 1 Replication Manual](docs/pdfs/Role1_QGIS_and_Data_Replication_Manual.pdf) and [Role 2 Algorithms & Handoff Manual](docs/pdfs/Role2_Optimization_Algorithms_and_API_Handoff_Manual.pdf).)*

3. **Run Financial Audit Scripts:**

```bash
python scripts/audit_real_pilot.py
python scripts/calc_financials.py
python scripts/calc_startup_pl.py
```

---

## Role 2 Backend API

The role-aware dashboard reads `/api/analytics`, `/api/role2/summary` and `/api/role2/hardware` at startup. If the API is unavailable, the UI falls back to the same verified Role 2 datasets embedded in `src/data/verifiedRole2Data.ts`.

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service + dataset readiness |
| `GET` | `/api/role2/summary` | Al Dyar recommended design, dispatch, economics, IEC KPIs |
| `GET` | `/api/role2/sizing-sweep` | 0–1,000 kWh BESS Pareto sweep |
| `GET` | `/api/role2/dispatch` | 8,760 h dispatch + representative summer/winter days |
| `GET` | `/api/role2/siting-audit` | Constrained Weber hub + IEC 60364 cable audit |
| `GET` | `/api/role2/solar-audit` | Stage 1 PVGIS / shading / thermal audit |
| `GET` | `/api/role2/hardware` | Procurement-ready PV / inverter / BESS / cable BOM with Egypt pricing and data-driven fit |
| `POST` | `/api/role2/bill-estimate` | EaaS resident bill estimate (`{ "monthlyBillEgp": 2500 }`) |
| `GET` | `/api/scenarios` · `/data/scenarios.json` | Precomputed 5-scale dashboard scenarios |
| `GET` | `/api/analytics` | Combined Role 2 datasets (dashboard compatibility) |

```bash
curl http://localhost:3000/api/role2/summary
curl -X POST http://localhost:3000/api/role2/bill-estimate \
  -H "Content-Type: application/json" \
  -d '{"monthlyBillEgp":2500}'
```
