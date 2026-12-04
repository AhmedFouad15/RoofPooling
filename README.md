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
│   ├── pdfs/                       # Publication-ready PDFs (Role 1 Technical Report & Replication Manual, Pitch, Financial Report, Data Guide, Outreach, Execution Plan)
│   ├── figures/                    # Verified 300-DPI Esri satellite overlays, clutter close-ups & GBA/DEM analytics
│   ├── source_md/                  # Editable Markdown sources, Role 1 Reports, Role 5 Master Notes & 5:35 Video Playbook
│   └── hackathon_guidelines/       # Official GIW26 Guidelines & QGIS 3D Shapefile guides
├── scripts/
│   ├── role1_extract_gba_3d.py     # Clips Official GlobalBuildingAtlas (1.shp) & HTTP 206 Range fetches 1.dbf
│   ├── role1_verify_layers.py      # Overture 2026-11-18.0, Sentinel-2 L2A STAC, Copernicus DEM & OSM corridor audits
│   ├── role1_generate_figures.py   # Renders Esri Z16/Z18 satellite ground-truth & height/slope analytics
│   ├── build_pilot_geojson.py      # Dec 21 3D wall-to-wall shading + BESS siting engine -> app/data/scenarios.json
│   ├── audit_real_pilot.py         # Real Al Dyar Compound (490 kWp) & 5th Settlement financial audit
│   ├── calc_financials.py          # Multi-scale & EaaS SPV financial comparison model
│   └── calc_startup_pl.py          # 3-Year Platform P&L projection (SaaS + EPC Design + EaaS)
├── app/
│   ├── index.html                  # Executive 3D MapLibre + Deck.gl interactive dashboard (official GBA metadata)
│   └── data/scenarios.json         # Pre-computed 5-scale New Cairo scenarios (1,954.3 KB)
└── data/
    ├── role1_geospatial/           # Clipped Official GBA 3D GeoJSONs (WGS84 & EPSG:32636), OSM roads/zones & DEM/STAC audits
    └── pilot_new_cairo/            # Live empirical PVGIS v5.3, NASA POWER & OpenStreetMap pilot data
```

---

## Key Verified Pilot Numbers (New Cairo)

* **PVGIS v5.3 (`PVGIS-SARAH3`, `30.005° N, 31.465° E`, 26° tilt):** `1,876.77 kWh/kWp/yr` (`2,230.36 kWh/m²/yr` GHI)
* **NASA POWER Climatology (25-yr):** `21.82 °C` annual mean, `45.49 °C` extreme peak (Jun 2024) — driving liquid-cooled LFP BESS specs
* **Official 3D Massing (`GlobalBuildingAtlas 1.shp / 1.dbf`):** `12,779` raw (`9,361` habitable `H >= 2.5 m, A >= 40 m²`) buildings in the New Cairo Pilot BBox with `100.0%` real LoD1 height completeness — vs. `0.0%` (`0 / 9,869`) real heights in Overture Maps `2026-11-18.0` and `0.0%` in OpenStreetMap
* **Al Dyar Compound Upgrade (`OSM way 251573210`):** Official GBA uncovers **`894` habitable buildings (`204,415.9 m²` footprint, mean `6.59 m`)** vs. only `123` buildings (`31,865.4 m²`) mapped in OSM, plus `42,230.5 m` intersecting compound roads (`85,525.5 m` corridor extract) and `39,059.0 m²` open utility/garden/parking zones across sites
* **Copernicus DEM & Sentinel-2 L2A Verification:** `100.0%` of sampled DEM terrain grid points lie `<= 5.0°` slope (`0.65°–3.35°` across full 128.4 ha Al Dyar; `0.42°–3.39°` in 5th Settlement), backed by `5` cloud-free `< 5%` Sentinel-2 scenes on MGRS tile `36RUU` (latest `2026-12-03` at `2.98%` cloud)
* **Top-15 Pooled Pilot (`490 kWp` — `< 500 kW` Law No. 87/2015 license-exempt):**
  * **Pooled Clean Unshaded Roofs:** `15` single-building Al Dyar hosts (`8,164.9 m²` footprint, `489.8 kWp` -> `490 kWp` rounded) + `490 kWh` shared liquid-cooled LFP BESS (`303.0 m ASL` live-queried roadside setback pad)
  * **Total CAPEX:** `13.68M EGP` (`$253,333 @ 54 EGP/USD`)
  * **Year-1 Generation & Carbon:** `919,617 kWh/yr` | `505.8 metric tons CO₂/yr` avoided
  * **EaaS Split (20% Resident Discount + 10% Host Credit):** `513,146 EGP` Year-1 resident savings | `205,259 EGP/yr` roof-host credits | `6.85-yr` payback & `16.4%` IRR base case (`6.12-yr` & `18.3%` unlevered / `24%+` levered with EBRD GEFF / CBE green debt)

---

## Quick Start (Role 1 Pipeline, 3D Prototype & Financial Scripts)

1. **Regenerate Role 1 Verification Layers & Interactive 3D Dashboard (for live demo / 60fps OBS recording):**

```bash
python -u scripts/role1_verify_layers.py
python -u scripts/role1_generate_figures.py
python -u scripts/build_pilot_geojson.py
cd app
python -m http.server 8080
```
Then open `http://localhost:8080` in Chrome or Edge. *(Run `python -u scripts/role1_extract_gba_3d.py` when refreshing clipped extracts from the Greater Cairo `1.shp` / `1.dbf` archive; see [Role 1 Replication Manual](docs/pdfs/Role1_QGIS_and_Data_Replication_Manual.pdf).)*

2. **Run Financial Audit Scripts:**

```bash
python scripts/audit_real_pilot.py
python scripts/calc_financials.py
python scripts/calc_startup_pl.py
```
