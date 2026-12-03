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
│   ├── pdfs/                       # Publication-ready PDFs (Pitch, Financial Report, Data Guide, Outreach, Execution Plan)
│   ├── source_md/                  # Editable Markdown sources, Role 5 Master Notes & 5:35 Video Playbook
│   └── hackathon_guidelines/       # Official GIW26 Guidelines & QGIS 3D Shapefile guides
├── scripts/
│   ├── build_pilot_geojson.py      # 2-stage 3D shading + optimal BESS siting engine -> app/data/scenarios.json
│   ├── audit_real_pilot.py         # Real Al Dyar Compound (490 kWp) & 5th Settlement financial audit
│   ├── calc_financials.py          # Multi-scale & EaaS SPV financial comparison model
│   └── calc_startup_pl.py          # 3-Year Platform P&L projection (SaaS + EPC Design + EaaS)
├── app/
│   ├── index.html                  # Executive 3D MapLibre + Deck.gl interactive dashboard
│   └── data/scenarios.json         # Pre-computed 5-scale New Cairo scenarios
└── data/
    └── pilot_new_cairo/            # Live empirical PVGIS v5.3, NASA POWER & OpenStreetMap pilot data
```

---

## Key Verified Pilot Numbers (New Cairo)

* **PVGIS v5.3 (`PVGIS-SARAH3`, `30.005° N, 31.465° E`, 26° tilt):** `1,876.77 kWh/kWp/yr` (`2,230.36 kWh/m²/yr` GHI)
* **NASA POWER Climatology (25-yr):** `21.82 °C` annual mean, `45.49 °C` extreme peak (Jun 2024) — driving liquid-cooled LFP BESS specs
* **Real OSM Pilot — Al Dyar Compound (`way 251573210`):** `123` buildings (`31,865.5 m²` total roof footprint), `42.23 km` internal roads, `7` garden/open utility zones (`22,600 m²`)
* **Top-25 Pooled Pilot (`490 kWp` — `< 500 kW` Law No. 87/2015 license-exempt):**
  * **Total CAPEX:** `13.68M EGP` (`$253,333 @ 54 EGP/USD`)
  * **Year-1 Generation & Carbon:** `919,617 kWh/yr` | `505.8 metric tons CO₂/yr` avoided
  * **EaaS Split (20% Resident Discount + 10% Host Credit):** `513,146 EGP` Year-1 resident savings | `205,259 EGP/yr` roof-host credits | `6.85-yr` payback & `16.4%` IRR base case (`6.12-yr` & `18.3%` unlevered / `24%+` levered with EBRD GEFF / CBE green debt)

---

## Quick Start (3D Prototype & Financial Scripts)

1. **Launch the Interactive 3D Dashboard (for live demo / 60fps OBS recording):**

```bash
python scripts/build_pilot_geojson.py
cd app
python -m http.server 8080
```
Then open `http://localhost:8080` in Chrome or Edge. *(Pass `--heights-csv path/to/gba_heights.csv` to `build_pilot_geojson.py` to swap in clipped GlobalBuildingAtlas heights.)*

2. **Run Financial Audit Scripts:**

```bash
python scripts/audit_real_pilot.py
python scripts/calc_financials.py
python scripts/calc_startup_pl.py
```
