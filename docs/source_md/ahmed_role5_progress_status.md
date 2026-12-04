# Ahmed Fouad — Role 5 Progress Report & Remaining Action Plan

> Over 75% of the analytical, financial, regulatory, and scripting heavy lifting for Role 5 is complete and committed in the project repository. What remains is syncing GitHub, plugging in Carlos & Abdullah's live survey/EPC quotes, supporting Mark & Shahed on the 3D UI KPIs, and filming and editing the 5:35 winning video.

## Scope Summary (Your Overlapping Responsibilities)

Per the team's overlapping execution structure, your responsibilities span three tracks:

1. **Lead — Role 5 (Business Model, Financials & Video Direction):** Supported by Mark Fahim & Shahed Saad Alhaj.
2. **Contributor — Role 2 (Solar & Battery Optimization):** Supporting Mark Fahim on demand/economics alignment.
3. **Contributor — Role 3 (3D UI/UX & Interactive Prototype):** Supporting Shahed Saad Alhaj on executive KPI design.

> [!IMPORTANT]
> <strong>Core Principle Going Into Production:</strong> All financial numbers, legal defenses, and video timestamps are now backed by live <strong>PVGIS v5.3</strong>, <strong>NASA POWER</strong>, <strong>OpenStreetMap</strong>, and <strong>EgyptERA</strong> data inside <code>roof-pooling-giw26</code>. Do not improvise numbers on camera—stick strictly to the audited pilot figures below.

---

# 1. What Has Been Completed (Verified in Repository)

| Deliverable Area | Status | What Was Built & Verified | Repository Location |
| :--- | :--- | :--- | :--- |
| **1. Egypt Market & Regulatory Audit** | **Done (100%)** | Verified EgyptERA Residential Tiers 1–7 (`2.18–2.74 EGP/kWh`) and Commercial Tiers (`2.64–2.79 EGP/kWh`) + service fees; Elsewedy LV armored aluminum trenching (`~430–790 EGP/m`); local LFP prices vs BNEF/NREL BESS benchmarks; CBE `5%` SME & EBRD GEFF `10–15%` cashback grant; Decree `184/2013` (`2%` PV customs) & Law `87/2015` (`< 500 kW` exemption). | `docs/source_md/roof_pooling_role5_master_notes.md` & `docs/pdfs/Roof_Pooling_Business_Financial_Report.pdf` |
| **2. Live New Cairo Pilot Financial Case** | **Done (100%)** | Retrieved live **PVGIS v5.3** (`1,876.77 kWh/kWp/yr` at 26° tilt), **NASA POWER** (`21.82 °C` mean, `45.49 °C` Jun 2024 peak), and **OSM** footprints for **Al Dyar Compound (`123` bldgs)** & **5th Settlement Block `251573566` (`103` bldgs)**. Audited `< 500 kW` exempt EaaS pilot (`490 kWp` pre-GBA `13.68M EGP` baseline in `audit_real_pilot.py`, subsequently upgraded in Role 2 GBA 3D pipeline to **`493.2 kWp / 490 kWh`**, `14.55M EGP` incl. full IEC 60364 cabling, `516,443 EGP/yr` resident savings, `206,577 EGP/yr` host credits, `6.61-yr` payback / `16.96%` EaaS IRR), plus 3-Yr Platform P&L (`3.57M → 23.85M EGP`, `76.3%` EBITDA). | `scripts/audit_real_pilot.py`, `scripts/role2_bess_stage2.py`, `scripts/calc_financials.py`, `scripts/calc_startup_pl.py`, `data/pilot_new_cairo/` |
| **3. Business Model Narrative & Judge Q&A** | **Done (100%)** | Framed *"Carpooling for Rooftops"* 1-line hook, 3-phase GTM (`SaaS Wedge → Ring-Fenced EaaS SPVs → Citywide VPP`), competitor matrix vs Project Sunroof / solo EPCs / Benban IPPs, and 6 sharp judge rebuttals (`Law 119/2008 Ch. 4`, `NUCA G+3 caps`, `Circular 3/2023`, `UL 9540A / NFPA 855` liquid-cooled LFP, FX-indexed ESAs). | `docs/source_md/roof_pooling_role5_master_notes.md` |
| **4. Shot-by-Shot 5:35 Video Playbook** | **Done (100%)** | Built complete `0:00 – 5:35` 10-shot storyboard (~765 spoken words, ~138 WPM) assigning exact lines & camera layers across all 5 teammates, visual ratios (45% live 3D UI, 25% A-roll/PiP, 15% Cairo B-roll, 15% charts), OBS/CapCut `-14 LUFS` audio settings, and a 6-shot New Cairo B-roll list. | `docs/source_md/roof_pooling_video_playbook.md` |
| **5. Project PDF Kit & Local Git Repo** | **95% Complete** | Generated 5 matching PDFs (`Pitch`, `Business Report`, `Data Guide`, `Outreach Directory`, `Execution Plan`) and committed all 34 files cleanly to `C:\Users\Ahmed\roof-pooling-giw26` on `main`. *(Only interactive GitHub auth/push remains.)* | `C:\Users\Ahmed\roof-pooling-giw26` (`docs/pdfs/`) |

---

# 2. What Is Remaining for You to Finish

All heavy research and financial modeling is behind you. Your remaining work is **coordination, validation alignment, filming, and final video editing**, organized in priority order below.

## Step 1: Push the Repository to GitHub *(2 Minutes — Immediate)*

Because automated background shells cannot click a browser login popup, run this once from your own PowerShell window so all 4 teammates can pull the repo from `https://github.com/AhmedFouad15/RoofPolling.git`:

```powershell
cd C:\Users\Ahmed\roof-pooling-giw26
git push -u origin main
```

*(Alternatively, add your public key `C:\Users\Ahmed\.ssh\id_ed25519.pub` to GitHub SSH Settings.)*

## Step 2: Sync Validation & Geometry Numbers *(Depends on Carlos & Abdullah)*

* **Plug Real Survey & EPC Data into Shot 04 (`1:10 – 1:45`):** In `roof_pooling_video_playbook.md`, Carlos's spoken script currently has placeholders `[X%]`, `[Y%]`, and `[Cairo Solar EPC Verified]`. As soon as Carlos & Abdullah collect 15–25 Greater Cairo survey responses and 2–3 EPC sanity-check calls, insert those exact verified percentages and quotes.
* **Align Pilot kWp with Clipped 3D Heights:** Once Abdullah clips `GlobalBuildingAtlas` heights for Al Dyar Compound and Mark runs Spencer/NOAA 108-ray `cKDTree` 3D shading (`role2_solar_stage1.py`), verify how many of the `894` habitable GBA roofs survive shading (`26` compact hosts = **`493.2 kWp / 490 kWh`** in `role2_bess_stage2.py`), ensuring video KPIs match Shahed's 3D dashboard to the exact decimal.

## Step 3: Support Role 2 & Role 3 *(Co-Building with Mark & Shahed)*

* **KPI Schema Check (Role 2 — with Mark):** Confirm Mark's exported GeoJSON files (`1_house`, `3_houses`, `compound`, `district_heatmap`) embed clean financial properties (`kwp`, `bess_kwh`, `capex_egp`, `payback_yrs`, `annual_savings_egp`, `co2_tons`) so the UI never displays stale hardcoded values.
* **Executive Dashboard Polish (Role 3 — with Shahed):** Review the live 3D web interface before recording to enforce three strict rules:
  1. Zero childish gamification—clean dark/slate investor-grade styling.
  2. Smooth preset `flyTo` camera transitions and zero loading spinners during screen capture.
  3. Picture-in-picture webcam bubble placement leaves the KPI sidebar 100% unobstructed.

## Step 4: Film Field B-Roll & Camera Takes *(30–45 Minutes)*

* **New Cairo / GUC B-Roll (Shoot 16:9 Horizontal Landscape at 1080p):**
  1. Tall apartment tower casting shadow onto a shorter neighboring villa roof (5s).
  2. Cluttered Cairo rooftop showing water tanks, satellite dishes, and HVAC units (4s).
  3. Clean unobstructed flat compound roof or clubhouse terrace (4s).
  4. Compound parking bay / electrical kiosk near an access road (4s).
  5. Bright Cairo midday sun / residential AC condensers / digital meter (3s).
  6. Candid 5-person team huddle around laptops viewing the 3D Cairo map (5s).
* **Record Your Spoken A-Roll Segments:** Shoot `Shot 01–02` (Problem & Carpooling Hook), `Shot 08` (120 kWp Unit Economics), `Shot 09` (`4:20–4:45` Platform P&L), and `Shot 10` (Closing Line) **facing a bright window** using wired earbuds or a clip-on lavalier mic—never a built-in laptop mic.

## Step 5: Direct, Edit, Master Audio & Submit *(2–3 Hours)*

* **Assemble in CapCut Desktop or DaVinci Resolve (Free):** Combine Mark & Shahed's `1080p 60fps` OBS UI captures, all 5 teammates' camera takes, Carlos's animated survey bars, and your New Cairo B-roll following the 10-shot sequence.
* **Audio & Visual Polish:** Normalize all voices to **`-14 LUFS`** (`-1.0 dBTP` ceiling), duck background instrumental beat to **`-28 dB`**, add burned-in English captions, and animate rolling KPI counters (`-23.3% CAPEX`, `509.0 tons CO₂/yr`).
* **Final QA Gate:** Confirm runtime is **≤ 6:00** (target **5:25–5:45**), zero slideshow segments, all 5 teammates appear on camera, all data sources (`GlobalBuildingAtlas`, `PVGIS v5.3`, `NASA POWER`, `Esri`, `Sentinel-2`, `OpenStreetMap`, `Copernicus DEM`, `EgyptERA`) are explicitly named, and upload 2+ hours before deadline.

---

# 3. Quick Action Tracker (At a Glance)

| Priority | Remaining Task | Owner(s) | Blocked By | Target Effort |
| :---: | :--- | :--- | :--- | :--- |
| **P0** | Run `git push -u origin main` in PowerShell | **Ahmed** | Nothing (Ready now) | 2 min |
| **P1** | Update Shot 04 placeholders & sync Al Dyar kWp | **Ahmed + Carlos + Abdullah** | Survey & 3D shading run | 20 min |
| **P2** | Audit 3D UI KPI sidebar & GeoJSON schema | **Ahmed + Mark + Shahed** | Mark's 4 GeoJSON outputs | 45 min |
| **P3** | Shoot New Cairo B-roll + teammate A-roll takes | **Ahmed + Whole Team** | Finalized UI & survey numbers | 45 min |
| **P4** | Edit, master (`-14 LUFS`), caption & QA ≤ 6:00 video | **Ahmed + Shahed + Mark** | All footage & OBS clips | 2.5 hrs |

> [!TIP]
> <strong>Fastest Next Win Today:</strong> Right after pushing the repo to GitHub, run <code>python scripts/audit_real_pilot.py</code> once with Mark and send Carlos the 4-question survey link so validation and 3D prototype work move in parallel.
