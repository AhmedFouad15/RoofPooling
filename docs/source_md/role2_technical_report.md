# Executive Summary & Role 2 Optimization Scope

This report documents the complete mathematical design, live 8,760-hour physics verification, constrained multi-scale optimization, and IEC cable engineering audit for **Workstream 2: Solar & Battery Optimization** in **Roof Pooling (GIW26 Track 2 — Greater Cairo)**. Strict competition boundaries apply throughout: optimization solves **Track 2A (Pooled Rooftop Solar PV)** and **Track 2B (Shared Liquid-Cooled LFP Battery Storage)** for residential compounds, excluding unapproved EV charging or gamification mechanics.

> [!IMPORTANT]
> <strong>Role Ownership & Team Integration:</strong> Workstream 2 was engineered by Lead <strong>Mark Fahim</strong> with active systems and financial co-development from Contributor <strong>Ahmed Fouad</strong>. Upstream <code>EPSG:32636</code> 3D building footprints, Copernicus DEM slopes, and OSM corridors from Role 1 (Abdullah Saad, Carlos Emad) directly parameterize Stage 1 and Stage 2, whose verified 5-scale outputs feed Role 3 (Shahed Saad Alhaj) and Role 5 financials.

Whereas early hackathon prototypes relied on static single-angle shading approximations and naive greedy battery rules, this completed Role 2 optimization stack validates **full 8,760-hour Cairo EET operation**, upgrades Stage 1 to **108-ray (12-month × 9-hour) irradiance-weighted 3D shadow casting** with `height_var` sensitivity bounds, introduces an exact **daily 1D-bisection Water-Filling Evening Peak-Shaving Smart EMS**, proves thermal survivability under New Cairo's **45.49 °C** extreme heat (`163` BMS-derated hours prevented by liquid cooling), and eliminates a critical **4.13% IEC voltage drop failure** discovered during initial global host selection via spatially compact host clustering (`max ΔV = 2.21% <= 3.0%`).

| Optimization Module | Empirical Grounding & Physics Standard | Spatial Scope / Simulation Horizon | Key Verified Optimization Outcome | Audit Status |
| :--- | :--- | :--- | :--- | :--- |
| **Solar Geometry & Yield** | Live PVGIS v5.3 (`seriescalc` + `SARAH3`) | 8,760 hrs (`EET = UTC+2`) @ 30.0147° N | `1,876.77 kWh/kWp/yr` calibrated yield; solar elev **RMSE = 0.1703°** vs `H_sun` | **Validated** |
| **PV Cell Thermal Model** | Faiman (`U0=25.0, U1=6.84, γ=-0.35%/°C`) | 8,760 hrs + Jun '24 extreme (`45.49 °C`) | Max 2023 `T_cell = 68.24 °C`; extreme peak `T_cell = 70.05 °C` (`-15.77%` derate) | **Verified** |
| **Multi-Season 3D Shading** | 108-ray `cKDTree` (`r=85m`), 22% diffuse sky | `894` Al Dyar + `597` 5th St. 3-Blocks | Al Dyar Winter max **34.97%** > Summer **9.54%**; P90 `height_var` max **18.41%** | **Deployed** |
| **Water-Filling Smart EMS** | 92% LFP RT eff., 10–95% SOC, 0.5C rate | 8,760 hrs (`1_house` -> `al_dyar`) | **0.0 kWh** AC & DC balance residual; Al Dyar SCR **65.1%**, Peak Shave **-25.1%** | **Exact Conservation** |
| **Liquid vs. Air Cooling** | Active chiller (>32°C) vs air rack +8.5°C | 8,760 hrs @ `490 kWh` Al Dyar LFP | Prevents **163 BMS-derated hrs** (`T_cell <= 28.6 °C` vs `49.3 °C`), extends life to **18.0 yrs** | **Track 2B Proven** |
| **Compact Hub & IEC Cables** | Weber siting + IEC 60364-5-52 (`<=3.0% ΔV`) | `26` Al Dyar compact hosts (`493.2 kWp`) | Conductor **-72.7%** (`2,763 m` vs `10,119 m`), **max ΔV = 2.46% PASS**, `0.81%` `I²R` loss | **IEC Compliant** |

---

# 2. Stage 1 Solar Physics: 8,760-Hour PVGIS, Solar Position & Faiman Thermal Audit

## 2.1 Live 8,760-Hour PVGIS v5.3 Time Series & Bankable Calibration

Role 2 (`scripts/role2_solar_stage1.py`) queried JRC PVGIS v5.3 `seriescalc` (`lat=30.0147, lon=31.4697, startyear=2023, endyear=2023, pvcalculation=1, peakpower=1, loss=14, angle=26, aspect=0`) and archived all **8,760 hourly records** in `data/role2_optimization/pvgis_new_cairo_hourly_2023.csv`. Because PVGIS delivers timestamps in `UTC` (e.g., `20230101:0009`), timestamps were explicitly converted to **Egypt Standard Time (`EET = UTC+2`)** for diurnal demand alignment while retaining exact `UTC` instants for astronomical solar tracking.

Single-year `2023` raw PVGIS AC yield totaled **1,835.12 kWh/kWp/yr** (`2,410.94 kWh/m²` POA irradiance), compared against the 19-year `PVGIS-SARAH3` (`2005–2023`) bankable benchmark of **1,876.77 kWh/kWp/yr** (`pvgis_26deg.json`). Hourly specific generation was linearly scaled by **`1.02269`** so 8,760-hour integration equals the multi-year `1,876.77 kWh/kWp/yr` baseline transparently.

## 2.2 Spencer Astronomical Validation & Faiman Thermal Derating

Astronomical solar declination `δ`, Equation of Time `EoT`, solar hour angle `ω`, solar elevation `α`, and azimuth `γ` were evaluated using the Spencer (1971) / NOAA series across all 8,760 UTC timestamps and checked directly against PVGIS satellite-derived solar altitude `H_sun` across **`4,085` daytime hours (`H_sun > 5°`)**:
* **Mean Absolute Error (`MAE`):** **0.1384°**
* **Root Mean Square Error (`RMSE`):** **0.1703°** (max error **0.3572°** across the full year — confirming zero longitude/timezone sign drift).

Rooftop PV cell temperatures were modeled hourly via the **Faiman equation** (`T_cell = T2m + POA / (25.0 + 6.84 * WS10m)` with crystalline-silicon coefficient `γ_Pmax = -0.35%/°C`):
* **2023 Climate Audit:** Peak ambient `T2m = 40.80 °C` produced **`T_cell = 68.24 °C`**, contributing **5.68%** annual POA-weighted pure thermal loss (part of PVGIS SARAH3's total `l_tg = -8.81%` temperature and low-irradiance loss).
* **Cairo Extreme Heat Audit:** Under NASA POWER's June 2024 peak **`45.49 °C`** ambient (`950 W/m² POA`, `2.0 m/s` wind), rooftop cells reach **`70.05 °C`**, causing **-15.77% peak-hour power derating**.

## 2.3 108-Ray Multi-Season 3D Neighbor Shading & GBA `height_var` Propagation

Replacing single-angle screening with true seasonal raycasting, `role2_solar_stage1.py` constructs a metric `EPSG:32636` `cKDTree` (`radius = 85.0 m`) and casts **108 sun rays** (`12 months × 9 solar hours`, `08:00–16:00` on the 21st of each month) weighted directly by empirical PVGIS monthly-hourly `G(i)` irradiance. For each neighbor `j` taller than target `i` (`H_j > H_i + 0.5 m`), wall-to-wall gap `max(0, dist - r_i - r_j)` and shadow cone overlap attenuate only the direct beam while preserving **22% diffuse sky irradiance** (`1 - 0.78 * f_occ`). Conservatively propagating Role 1 GBA height uncertainty (`H_j + 0.5 * var_j` vs `H_i - 0.5 * var_i`) yields an upper-bound `annual_shading_p90_pct` per roof.

| Pilot GeoJSON Cohort (H >= 2.5m, A >= 40m²) | Habitable Roofs | Shaded Roofs (>1% / >5%) | Winter Max (Dec 21) | Equinox Max (Mar/Sep) | Summer Max (Jun 21) | Annual Weighted Max | P90 GBA Uncertainty Max | Total Technical Potential |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Al Dyar Compound** | 894 | **61** (24 >5%) | **34.97%** | 17.14% | 9.54% | **15.97%** | **18.41%** | **12,265.1 kWp** (22.995M kWh/yr) |
| **5th Settlement Blk 251573566** | 190 | **34** (7 >5%) | **32.14%** | 17.64% | 16.65% | **13.33%** | **16.30%** | **3,431.2 kWp** (6.420M kWh/yr) |
| **5th Settlement 3-Block Cluster** | 597 | **66** (13 >5%) | **32.14%** | 17.64% | 16.65% | **13.42%** | **17.23%** | **10,634.1 kWp** (19.907M kWh/yr) |

*(Example Solo Feasibility Proof: Building `#1548345` in Block `251573566` experiences **32.14% winter solstice loss** and **8.93% annual irradiance-weighted shading loss** — demonstrating why winter screening alone exaggerates full-year loss if summer overhead sun isn't integrated, and why multi-season raycasting improves bankability.)*

<div style="page-break-inside: avoid; text-align: center;">
<img src="file:///C:/Users/Ahmed/roof-pooling-giw26/docs/figures/role2_fig1_seasonal_shading_and_yield.png" style="width: 100%; height: auto; border: 1px solid #E6DAC4; border-radius: 4px; margin: 2mm auto; display: block;" />
<p style="text-align: left;"><em>Figure 1: (Left) Monthly PVGIS-SARAH3 specific yield (1,876.77 kWh/kWp/yr) and Faiman peak rooftop cell temperatures (reaching 70.05 °C under 45.49 °C extreme ambient). (Right) Mean shading loss among affected roofs across Winter Dec 21, Equinox, Summer Jun 21, Annual Irradiance-Weighted average, and GBA P90 height-uncertainty bounds.</em></p>
</div>

---

# 3. Stage 2 Shared LFP BESS Dispatch, Thermal & Capacity Optimization

## 3.1 3D-Volume Cairo Diurnal Loads & Exact Water-Filling Evening Smart EMS

Diurnal hourly demand profiles (`8,760` hrs in `EET = UTC+2`) were synthesized from live PVGIS 2023 `T2m` Cooling Degree Hours (`CDH = max(0, T2m - 24.0 °C)`), weighted toward late afternoon/evening HVAC operation (`13:00–01:00` multiplier `1.30x`) and scaled to participating 3D building volumes. Simulating `10` independent unpooled homes (with independent stochastic occupancy jitter and private `15 kWh` batteries = `150 kWh`) vs. `10_cluster` (`119.4 kWp` + `120 kWh` shared hub) mathematically quantifies **load-diversity peak coincidence reduction of 25.6%** (`147.0 kW` non-coincident sum -> `109.5 kW` coincident peak) while cutting storage capacity **20.0% (`150 kWh -> 120 kWh`)**.

For LFP dispatch (`η_rt = 92.0%`, `η_c = η_d = sqrt(0.92)`, SOC `[10%, 95%]`, `0.5C` max power, `0.005%/hr` self-discharge), initial greedy afternoon discharge prematurely depleted the battery between `15:00–16:30` before the `19:00–21:00` Cairo peak arrived. Role 2 replaced greedy rules with an exact daily **1D-bisection Water-Filling Smart EMS** triggered at `15:00 EET` over `15:00–23:00` deficits (projecting pre-deficit surplus charging strictly up to `95% SOC` minus self-discharge), finding the optimal grid ceiling `P_cap*` that flatly caps evening grid draw down to the `10%` floor. Every 8,760-hour simulation passed both runtime AC bus energy balance (`ac_residual = 0.000000 kWh`) and DC battery storage balance (`dc_residual = 0.000000 kWh`).

| Scale Scenario (PV / BESS Spec) | Annual PV (kWh) | Annual Load (kWh) | SCR (%) | SSR (%) | Evening Peak kW (Before → After) | Evening Energy Shaved (%) | DC EFC / yr | AC & DC Residual |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **1_house** (4.8 kWp / 5 kWh Air) | 8,204 | 7,200 | 55.86% | 61.86% | 3.8 → 2.2 kW (**-43.6%**) | 47.9% | 310.3 | **0.0 kWh** |
| **3_houses** (40.8 kWp / 40 kWh Liq) | 76,572 | 72,000 | 55.30% | 57.34% | 27.9 → 18.9 kW (**-32.3%**) | 38.3% | 310.4 | **0.0 kWh** |
| **10_cluster** (119.4 kWp / 120 kWh Liq) | 223,669 | 255,000 | 62.05% | 53.18% | 109.5 → 70.1 kW (**-36.0%**) | 32.0% | 309.4 | **0.0 kWh** |
| **al_dyar Liquid** (493.2 kWp / 490 kWh) | 925,525 | 1,150,000 | **65.10%** | 51.27% | 444.9 → 333.3 kW (**-25.1%**) | **28.9%** | 308.5 | **0.0 kWh** |

<div style="page-break-inside: avoid; text-align: center;">
<img src="file:///C:/Users/Ahmed/roof-pooling-giw26/docs/figures/role2_fig2_8760h_bess_dispatch_profiles.png" style="width: 100%; height: auto; border: 1px solid #E6DAC4; border-radius: 4px; margin: 2mm auto; display: block;" />
<p style="text-align: left;"><em>Figure 2: Al Dyar 24-hour Water-Filling Smart EMS dispatch profiles across July Peak Summer Day (Left) and December 21 Winter Solstice Day (Right), demonstrating daytime charging to 95% SOC followed by flat evening peak capping (17:00–23:00 EET at 92.6 kW in Winter) down to the 10% SOC reserve floor.</em></p>
</div>

## 3.2 Track 2B Thermal Counter-Factual & 0–1,000 kWh Sizing Sweep Proof

Running Al Dyar's identical 8,760-hour profile with an **Air-Cooled LFP counter-factual** (`T_cell = T2m + 8.5 °C`, BMS linearly derating C-rate `3.5%/°C` above `45 °C`) vs. **Active Liquid Cooling** (`722.9 kWh/yr` chiller parasitic load = only **0.08% of PV output** when `T2m > 32 °C`) empirically proves Track 2B hardware selection:
* **Air-Cooled LFP:** Cell temperatures spike to **49.3 °C** (2023 max; **54.0 °C** under Jun 2024 peak), triggering **163 BMS-derated hours** and shortening projected life to **10.1 yrs** (requiring Year-7/14 pack refreshes).
* **Liquid-Cooled LFP:** Cell temperatures stay bounded **`<= 28.6 °C`** in 2023 (**`29.6 °C`** extreme at `45.49 °C` ambient), achieving **0 BMS-derated hours** and **18.0 yrs** projected life (`308.5 EFC/yr` DC throughput vs `6,000`-cycle LFP rating).

Sweeping shared storage size `0 -> 1,000 kWh` on the `493.2 kWp` compact array reveals a textbook technical-financial knee right at **490 kWh (`1:1 kWh/kWp`)**:
* **Peak Shaving Saturation:** Evening peak kW shaving climbs from `0.0%` (`0 kWh`) -> `12.7%` (`200 kWh`) -> **25.1% (-111.6 kW at 490 kWh)** -> `26.2%` (`600 kWh`) -> `25.9%` (`1,000 kWh`), declining slightly above `600 kWh` as summer midday AC limits recharge (~550 kWh) while oversized containers add parasitic chiller draw.
* **Dual Economic Framing (Full IEC Cable CAPEX in Both Cases):** Including the audited `1,277,710 EGP` LV feeder + trench CAPEX (`14,554,110 EGP` total at `490 kWh`), strict Phase-1 Zero-Export yields **9.87% IRR** (`13.76%` at `0 kWh`), while Full-Compound EaaS (`894` estates absorbing 100% of `925,525 kWh/yr` yield + `150 EGP/kW/mo` demand relief) achieves **16.96% IRR** and **6.61-year payback**, delivering **2.95 hrs** backup autonomy (`135.4 kW` = 50% essential summer evening load).

<div style="page-break-inside: avoid; text-align: center;">
<img src="file:///C:/Users/Ahmed/roof-pooling-giw26/docs/figures/role2_fig3_bess_sizing_and_thermal_sweep.png" style="width: 100%; height: auto; border: 1px solid #E6DAC4; border-radius: 4px; margin: 2mm auto; display: block;" />
<p style="text-align: left;"><em>Figure 3: (Left) Al Dyar 0–1,000 kWh BESS capacity sweep proving evening peak kW shaving saturates above the 490 kWh (1:1 kWh/kWp) Pareto knee at 16.96% EaaS IRR. (Right) Liquid-cooled (28.6°C '23 / 29.6°C ext.) vs air-cooled LFP cell thermal curve across Cairo ambient temperatures showing 163 BMS-derated hours prevented above 45.0 °C.</em></p>
</div>

---

# 4. Constrained Weber BESS Siting & IEC 60364 LV Cable Engineering Audit

Global `solar_score` ranking initially selected 15 isolated roofs scattered across Al Dyar's entire `128.41 ha` footprint. Running Role 2's 3-phase 400V IEC 60364-5-52 feeder audit exposed an immediate fatal engineering flaw: **`10,118.9 m` of cumulative feeder runs** requiring up to **`XLPE Al 4x240 mm²` cables**, suffering **4.75% worst-case voltage drop (IEC `> 3.0%` FAIL)** and **12,680,990 EGP** cabling cost. Furthermore, the naive unconstrained geometric centroid fell **inside a residential building footprint** across all three pooled scales (`3_houses`, `10_cluster`, and `al_dyar_compound`) and breached `<= 25.0 m` roadside access (`27.0 m` in `10_cluster`; `30.9 m` in `al_dyar_compound`).

Role 2 resolved both issues jointly by optimizing **Spatially Compact Host Clustering (`select_compact_al_dyar_cluster`)** paired with **Constrained Street-Centerline Weber BESS Siting** (`>= 8.0 m` true polygon-edge clearance outside ALL `894` Al Dyar footprints — `15.37 m` achieved at Al Dyar, `12.44 m` in `3_houses`, `9.90 m` in `10_cluster` — outside pools, `0.0 m` drivable street centerline access, exact Open-Meteo Copernicus DEM query & `slope <= 5.0°`):

| Audited Site Configuration | Pooled Hosts & Radius | Total Conductor (1.28x) | Shared Street Trench (0.45x) | Peak 3-Ph ΔV (%) | IEC <= 3.0% | Annual I²R Loss | Auditable Cable + Trench CAPEX |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **3_houses** (Optimal Hub) | 2 hosts (40.8 kWp) | 66.8 m (Al 4×35) | 66.8 m | **0.43%** | **PASS** | 0.27% | **40,080 EGP** |
| **10_cluster** (Optimal Hub) | 5 hosts (119.4 kWp) | 245.6 m (Al 4×35) | 110.5 m | **1.21%** | **PASS** | 0.47% | **113,585 EGP** |
| *Al Dyar Naive Scattered Baseline* | *15 roofs across 128 ha* | *10,118.9 m (up to 4×240)* | *4,553.5 m* | *4.75%* | **FAIL** | *1.71%* | *12,680,990 EGP* |
| **al_dyar Compact Optimum** | **26 hosts (140.1 m rad, 493.2 kWp)** | **2,762.6 m (Al 4×35)** | **1,243.2 m** | **2.46%** | **PASS** | **0.81%** | **1,277,710 EGP** (-89.9%) |

All 26 compact Al Dyar solar hosts connect to street-centerline hub `(30.019327° N, 31.471492° E)` (`295.0 m ASL` exact Copernicus DEM, slope **`1.69°`**, **`0.0 m`** drivable street centerline offset, **`15.37 m`** building polygon clearance; `10_cluster` resolves **`281.0 m ASL`**) using one standardized **`XLPE Al 4x35 mm²`** cable spec, cutting conductor length by **`72.7%`**, more than halving resistive `I²R` energy loss (`1.71% -> 0.81%`), and saving **`11.40M EGP`** in LV cabling while staying safely below EgyptERA's **`< 500 kW` Circular 3/2023 limit** (`493.2 kWp`).

<div style="page-break-inside: avoid; text-align: center;">
<img src="file:///C:/Users/Ahmed/roof-pooling-giw26/docs/figures/role2_fig4_constrained_bess_siting_cables.png" style="max-height: 112mm; width: auto; max-width: 100%; border: 1px solid #E6DAC4; border-radius: 4px; margin: 2mm auto; display: block;" />
<p style="text-align: left;"><em>Figure 4: EPSG:32636 Al Dyar Compound spatial optimization map contrasting the rejected unconstrained centroid (hitting a building footprint 30.9 m off-road) against the constrained street-centerline Weber hub (295.0 m ASL, 1.69° slope, 0.0 m road offset, 15.37 m building clearance) serving 26 compact hosts (493.2 kWp, max ΔV = 2.46% IEC PASS).</em></p>
</div>

---

# 5. Live 3D Prototype Integration (`app/data/scenarios.json`)

Running `scripts/build_pilot_geojson.py` now ingests all Role 2 outputs dynamically into [app/data/scenarios.json](file:///C:/Users/Ahmed/roof-pooling-giw26/app/data/scenarios.json) (**2,137.1 KB**) and surfaces seasonal shading, true Role 2 CAPEX/IRR, and BESS KPIs directly in [app/index.html](file:///C:/Users/Ahmed/roof-pooling-giw26/app/index.html):
* **`1_house`:** Focus shaded roof `#1548345` (**`4.8 kWp`** actual GBA array / `5 kWh` air pack, `156,600 EGP`, `12.73 yrs` payback at 6% esc., `8.25%` IRR), **`8.93%` annual / `32.14%` winter GBA shading**, **`-43.6%`** peak shave (`10.1 yr` life, `163` BMS derates) — proving standalone disadvantage.
* **`3_houses`:** `3` roofs (`2` pooled, **`40.8 kWp / 40 kWh`**, `1.13M EGP`, `6.38 yr` payback, `17.58%` IRR @ Tier 7 `2.74`), `SCR 55.3%`, `-32.3%` peak kW, **`max ΔV = 0.43%`**.
* **`10_cluster`:** `10` roofs (`5` pooled, **`119.4 kWp / 120 kWh`**, `3.34M EGP`, `6.21 yr` payback, `18.03%` IRR @ Tier 7 `2.74`), **`-25.6%` diversity peak gain**, `-20%` storage sizing, `-36.0%` peak kW, **`max ΔV = 1.21%`**.
* **`al_dyar_compound`:** `894` habitable GBA roofs (**`26` compact hosts = `493.2 kWp < 500 kW`** / `490 kWh` liquid LFP, **`14.55M EGP`**, **`16.96%` EaaS IRR**, `6.61 yr` payback, `509.0 tCO2/yr` full pool / `331.4 t` Ph-1), `SCR 65.1%`, **`-25.1%` peak kW**, `0` derated hrs, **`max ΔV = 2.46% <= 3%`**.
* **`district_heatmap`:** `1,491` habitable roofs (`1,137` high-ROI score `>= 75`, `43` shaded `>= 5%` loss or score `< 60`), **`20,546 kWp` bankable PV**, `38.56M kWh/yr` yield, `21,208 tCO2/yr`.

## 5.1 Role 2 Verified Engineering Artifacts & Cross-Role Sign-Off

All Role 2 physics, optimization, and 3D GeoJSON artifacts reside in versioned repository storage ready for downstream consumption by Role 3 (3D Interactive Prototype) and Role 5 (Investor Financials & Video Direction):

| Pipeline Component | Primary Repository Path | Verified Size | Downstream Consumer & Contract Status |
| :--- | :--- | :---: | :--- |
| **Stage 1 Solar Physics** | `scripts/role2_solar_stage1.py` | 19.3 KB | Live PVGIS `pvgis_new_cairo_hourly_2023.csv` (540.4 KB) + `role2_stage1_solar_audit.json` (3.6 KB) |
| **Stage 2 BESS & Siting** | `scripts/role2_bess_stage2.py` | 39.2 KB | `role2_stage2_bess_dispatch_8760.json` (10.3 KB), `role2_bess_sizing_sweep.json` (4.3 KB), `role2_bess_siting_cable_audit.json` (29.4 KB) |
| **300-DPI Figure Suite** | `scripts/role2_generate_figures.py` | 20.3 KB | `docs/figures/role2_fig1..4.png` (300.6 KB, 352.0 KB, 420.7 KB, 2,062.4 KB) |
| **5-Scale UI Compiler** | `scripts/build_pilot_geojson.py` | 31.6 KB | Compiles `data/role2_optimization/scale1..5.geojson` → `app/data/scenarios.json` (2,137.1 KB) |

> [!TIP]
> <strong>Role 2 Engineering Verification Sign-Off:</strong> Every 8,760-hour balance passes with <strong>0.000000 kWh</strong> AC and DC residual, Spencer solar geometry validates within <strong>0.1703° RMSE</strong>, liquid-cooled LFP prevents all <strong>163 BMS-derated hours</strong>, and the 26-host Al Dyar cluster achieves <strong>2.21% max ΔV</strong> (IEC 60364 PASS) while staying below the <strong>500 kW</strong> EgyptERA Circular 3/2023 exemption ceiling (<strong>493.2 kWp</strong>).
