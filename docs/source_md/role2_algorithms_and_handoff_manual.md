# Role 2: Optimization Algorithms, Dispatch Model & Handoff Manual

> [!IMPORTANT]
> <strong>Role 2 Engineering &amp; Handoff Contract:</strong> This manual specifies the exact equations, LFP battery state-space equations, 5-scale GeoJSON contracts, CLI reproduction steps, and technical judge defense authored by <strong>Mark Fahim (Lead)</strong> and <strong>Ahmed Fouad (Contributor)</strong> for integration by <strong>Shahed Saad Alhaj (Role 3)</strong> and financial validation (Role 5).

---

# 1. Role 2 Code, Data & Figure Artifact Inventory

| Artifact Path | Size | Contents & Downstream Role |
| :--- | :---: | :--- |
| `scripts/role2_solar_stage1.py` | 19.3 KB | Live 8,760h PVGIS fetch, Spencer geometry, Faiman & 108-ray `cKDTree` shading |
| `scripts/role2_bess_stage2.py` | 39.2 KB | 8,760h Water-Filling LFP EMS, 0–1000 kWh sweep, Weber hub & IEC cable audit |
| `scripts/role2_generate_figures.py` | 20.3 KB | Generates 4 publication-grade 300-DPI PNG charts (`role2_fig1`–`role2_fig4`) |
| `scripts/build_pilot_geojson.py` | 31.6 KB | Compiles Role 2 scale GeoJSONs & JSON audits -> `app/data/scenarios.json` |
| `data/role2_optimization/pvgis_new_cairo_hourly_2023.csv` | 540.4 KB | 8,760 hourly PVGIS v5.3 records (`P, G(i), H_sun, T2m, WS10m`) |
| `data/role2_optimization/role2_stage1_solar_audit.json` | 3.6 KB | Solar RMSE (`0.1703°`), Faiman extreme thermal stats & seasonal shading summary |
| `data/role2_optimization/role2_stage2_bess_dispatch_8760.json` | 10.3 KB | 5-scale dispatch KPIs, `10_separate_solo`, air counterfactual & 24h day profiles |
| `data/role2_optimization/role2_bess_sizing_sweep.json` | 4.3 KB | Al Dyar `0–1,000 kWh` Pareto curve (SCR, Peak Shave, Phase-1 & Full IRR) |
| `data/role2_optimization/role2_bess_siting_cable_audit.json` | 29.4 KB | Naive centroid/scattered baseline vs constrained Weber hub + per-feeder `ΔV` |
| `data/role2_optimization/scale1_1_house.geojson` .. `scale5_*.geojson` | 2.5–1,278.7 KB | Pre-scored 5-scale GeoJSON packages consuming Role 1 GBA `EPSG:32636` data |

---

# 2. Mathematical Formulation Reference

## 2.1 Stage 1: Irradiance-Weighted 3D Shading & Composite Scoring

1. **Solar Elevation & Thermal Power:** Spencer (1971) solar angles at `UTC` validated to **`RMSE = 0.1703°`** (`MAE = 0.1384°`, `n = 4,085` sunlit hrs). Rooftop cell temperature uses Faiman parameters:

```text
T_cell(t) = T2m(t) + G(i)(t) / (25.0 + 6.84 * WS10m(t))
P_dc_norm(t) = 1.0 - 0.0035 * max(0.0, T_cell(t) - 25.0)
```

2. **108-Ray Seasonal Shadow Casting:** Across `m ∈ [1..12]` (21st day) and solar hours `h ∈ [8..16]` (`108` rays), neighbors within `85.0 m` (`cKDTree` in `EPSG:32636`) with `H_j > H_i + 0.5 m` cast direct beam shadows weighted by empirical monthly-hourly PVGIS `G(i)`:

```text
wall_gap = max(0, dist_ij - sqrt(A_i / pi) - sqrt(A_j / pi))
shadow_len = (H_j - H_i) / tan(alpha_ray)
f_occ = clip((shadow_len - wall_gap) / (2 * r_i + 2.0), 0, 1)  if ang_diff <= half_cone else 0
annual_loss_pct = sum(0.78 * max_j(f_occ) * W_poa) / sum(W_poa) * 100
```

3. **Composite Solar Score (0–100):** Balances sun access (**55%**), array scale (**30%**, saturating at `250 m²` net), and Role 1 GBA height confidence (**15%**, `max(0, 1 - height_var / 4.0)`).

## 2.2 Stage 2: Daily Water-Filling LFP Dispatch & IEC Cable Constraints

1. **Water-Filling Peak Cap (`15:00–23:00 EET`):** Each afternoon at `15:00`, the EMS projects `SOC_proj` (late-afternoon PV surplus charging strictly up to `0.95*E`), subtracts estimated self-discharge `Est_SD`, sets `E_use = (SOC_proj - Est_SD - SOC_min) * sqrt(0.92)`, and solves peak import ceiling `P_cap*` via 45-step bisection:

```text
find P_cap* : sum_{h=15..23} min(P_max_eff(h), max(0, Deficit(h) - P_cap*)) == E_use
```

2. **Conservative Verification Checks:** Runtime assertions verify `|PV + Grid_Imp + BESS_Dis - (Load + Aux_Cool + BESS_Chg + Grid_Exp)| < 1e-4 kWh` (`0.0 kWh` residual observed across all runs) and `0.10*E <= SOC <= 0.95*E` at every hour `t = 0..8759`.
3. **IEC 60364-5-52 Feeder Sizing (`400V` 3-Phase, `PF = 0.95`):** Street trench length `L = 1.28 * hypot(dx, dy)`. Minimum armored aluminum gauge (`4x35..4x240 mm²`, `ρ_60C = 0.0327 Ω·mm²/m`) is selected such that peak current stays below ampacity AND `%ΔV <= 3.0%`:

```text
I_peak = (kWp * 1000) / (sqrt(3) * 400 * 0.95)
%dV = (sqrt(3) * I_peak * L * ((0.0327 / A_mm2)*0.95 + 0.00008*0.3122)) / 400 * 100 <= 3.0%
```

---

# 3. 5-Scale GeoJSON & Dashboard Data Contract

Every feature inside `data/role2_optimization/scale*.geojson` and `app/data/scenarios.json` (`2,137.1 KB`) conforms to a strict typed schema:

| Key Name | Units / Domain | Downstream Consumers (Role 3 / Role 5) |
| :--- | :--- | :--- |
| `id` / `rec_idx`, `gba_id` | `int`, `string` | Unique key + Official GlobalBuildingAtlas provenance tooltip |
| `role` | `enum` (`pooled_host`, `offtaker`, `shaded_excluded`, `context_neighbor`, `high_roi`, `medium_roi`, `shaded`) | Deck.gl 3D extrusion color mapping & Energy Arc filtering |
| `height_m`, `height_var` | `float (m)` | 3D extrusion height (`height_m >= 2.5 m`) & GBA confidence interval |
| `area_m2`, `usable_m2`, `kwp_potential` | `float (m², kWp)` | `usable_m2 = 0.60 * area_m2`; `kwp_potential = usable_m2 / 10.0` |
| `annual_shading_loss_pct`, `winter_shading_pct`, `summer_shading_pct`, `annual_shading_p90_pct` | `float (%)` | Tooltip breakdown & seasonal shading sensitivity audit |
| `solar_score`, `annual_kwh_potential` | `float (0–100, kWh)` | Host ranking, SARAH3 bankable PV generation, and SaaS filtering |
| `bess` payload (Scales 2–4) | `dict` (`lat, lon, elev_m_asl, slope_deg, scr_pct, peak_kw_shave_pct, max_vdrop_pct, shared_street_trench_m`) | Sidebar BESS hardware badge, ColumnLayer height, and Arc targets |

---

<div style="page-break-before: always;"></div>

# 4. Automated End-to-End Python CLI Reproduction

Execute Stage 1 → Stage 2 → Figures → 3D Scenarios Engine sequentially from `roof-pooling-giw26/`:

```powershell
# 1. Stage 1: Live 8,760h PVGIS fetch, thermal audit & 108-ray 3D shading
python -u scripts/role2_solar_stage1.py
# 2. Stage 2: Water-filling LFP dispatch, sizing sweep & compact IEC cable audit
python -u scripts/role2_bess_stage2.py
# 3. Render all 4 Role 2 Vanilla Cream & Cherry Cola figures
python -u scripts/role2_generate_figures.py
# 4. Rebuild app/data/scenarios.json (2,137.1 KB) for the 3D UI
python -u scripts/build_pilot_geojson.py
```

> [!NOTE]
> <strong>Runtime Speed &amp; Offline Caching:</strong> Once <code>role2_solar_stage1.py</code> caches the <code>540.4 KB</code> <code>pvgis_new_cairo_hourly_2023.csv</code> table in <code>data/role2_optimization/</code>, all four scripts complete end-to-end in under <strong>25 seconds</strong> offline without re-hitting external PVGIS servers.

# 5. Judge Technical Q&A & Design Justifications

* **Question 1 — Why did Al Dyar host selection change from `15` scattered roofs to `26` compact roofs (`493.2 kWp`)?**
  Global non-spatial ranking wired `15` distant roofs across `128.41 ha` (`10,019 m` conductor, hitting **4.13% voltage drop** — failing the IEC `3.0%` limit — and `12.49M EGP` cabling). Adding spatial compactness (`select_compact_al_dyar_cluster`) clusters **`26` clean roofs within a `140.1 m` radius** (`493.2 kWp < 500 kW` Circular 3/2023 cap), siting the hub at **`16.67 m` true polygon clearance (`295.0 m ASL`)**, slashing conductor length **72.0%** (`2,808.2 m`), cutting trenching to **`1,263.7 m`**, achieving **2.21% max ΔV** with uniform `XLPE Al 4x35 mm²`, cutting cable CAPEX **89.6% (`1.30M EGP`)**, and halving resistive `I²R` losses (`0.82%`).
* **Question 2 — Why choose `490 kWh` (1:1 kWh/kWp) and Liquid Cooling for Cairo instead of cheaper air-cooled LFP?**
  First, the `0–1,000 kWh` sweep proves evening peak shaving rises from `0% -> 25.1% (-111.6 kW)` at `490 kWh`, then plateaus (`26.2%` at `600 kWh`, `25.9%` at `1,000 kWh` as midday AC limits PV recharge ~550 kWh), making `490 kWh` the optimal capital knee (**16.93% Full-Compound IRR**, `6.62 yr` payback w/ IEC cabling). Second, under Cairo ambient peaks (`40.8 °C` '23 / `45.49 °C` ext.), air-cooled racks hit **`49.3 °C` (`54.0 °C` ext., `163` BMS-derated hrs, `10.1 yr` life)** vs liquid **`<= 28.6 °C` (`29.6 °C` ext., `0` derates, `18.0 yr` life)** using **`722.9 kWh/yr` (`0.08%` of PV)**.
* **Question 3 — Why does greedy battery dispatch fail to shave evening peaks?**
  Cairo residential afternoon loads exceed sunset solar by `15:00–16:30 EET`, so naive greedy discharge drains 30%+ of stored energy *before* the `19:00–21:00` AC peak. Our **1D Water-Filling EMS** reserves stored energy to cap the evening peak uniformly (`-25.1%` in Al Dyar, `-36.0%` in 10-Building pool).
