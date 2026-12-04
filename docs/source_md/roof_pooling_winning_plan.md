# Roof Pooling: GIW26 Winning Execution Plan & 5-Person Task Split

> Winning a geospatial hackathon is rarely about having the longest slide deck—it comes from combining real 3D spatial precision, an executive-grade interactive demo, defensible Egyptian unit economics, and external market validation that proves real people and solar installers want your solution.

## Executive Strategy: Built to Score 100%

Every task in this execution plan maps directly to the official **GIW26 Hackathon Evaluation Rubric** (30% Technical & Spatial Precision, 25% Design & Experience, 25% Business & Operational Feasibility, 20% Interdisciplinary Integration) and uses an **overlapping Lead + Contributor structure** so every workstream has single-point ownership plus backup support:

1. **Executive Product Design:** An adult-facing, investor-ready 3D interactive web dashboard (zero childish gamification) showing Roof Pooling across five scales (`1 House → 3 Houses → 10 Buildings → Al Dyar Compound → City District`) plus live `Custom Pool` click-selection.
2. **Audited Business & Regulatory Depth:** Grounded in real EgyptERA tariffs (**2.74–2.79 EGP/kWh**), live PVGIS v5.3 SARAH3 yields (**1,876.77 kWh/kWp/yr**), **6.21–6.61 year** EaaS payback, and the **< 500 kW** Self-Consumption license-exemption advantage.
3. **Real-World Idea & Customer Verification:** External feedback from Cairo solar EPCs, a rapid survey of Greater Cairo residents/compound dwellers, and satellite/Street View ground-truthing of the 3D building dataset.

> [!IMPORTANT]
> <strong>Submission Rule Reminder:</strong> The qualifying deliverable is a <strong>maximum 6-minute video</strong>. Skip long team introductions, avoid static PowerPoint slideshows, and fill the runtime with teammates speaking in real time alongside your live 3D prototype, maps, validation charts, and brief real-world rooftop/compound footage.

---

# 1. Rubric Matrix: Average Teams vs. Winning Execution

| Evaluation Pillar (Weight) | What Average Teams Submit | How Roof Pooling Wins Top Marks |
| :--- | :--- | :--- |
| **Technical & Spatial Precision (30%)** | Static 2D map with hand-drawn pins and unverified guesses | Clips **Greater Cairo 3D GlobalBuildingAtlas** (`1.shp`/`2.shp` in `EPSG:32636`), computes **3D neighbor shading**, applies a **60% Cairo roof usability factor**, ground-truths with **Esri World Imagery / Sentinel-2**, and solves constrained **shared BESS siting** near roads, parking, and transformers. |
| **Design & Experience (25%)** | Plain slideshow or static GIS screenshots | Live **interactive 3D web dashboard** (MapLibre + Deck.gl or PyDeck) with 3D extruded buildings color-coded by solar score, animated energy-flow arcs to the optimal battery node, and an instant 4-scale switcher. |
| **Business & Operational Feasibility (25%)** | Generic claim that "solar saves money" | Presents **23.3% CAPEX reduction**, **16.96%–18.03% EaaS IRR**, **493.2 kWp Compound EaaS cash-flow splits** (20% resident discount + 10% roof-host credit), **plus real validation** from Cairo solar installers and resident surveys. |
| **Interdisciplinary Integration (20%)** | Disconnected technical slides with no cohesive product story | Uses a deliberate **Lead + Contributor** model across GIS, optimization, UI/UX, outreach, and business strategy—with every teammate explaining their contribution on camera. |

---

# 2. Five-Member Overlapping Task Division

Each role has **one Lead** (accountable for final delivery and quality) supported by **Contributors** who co-build, review, and prevent bottlenecks.

| Workstream | Lead (Owner) | Contributors (Support) | Primary Deliverable |
| :--- | :--- | :--- | :--- |
| **1. Geospatial & Data Pipeline** | **Abdullah Saad** | **Carlos Emad, Mark Fahim** | Clipped `EPSG:32636` 3D buildings, OSM constraints & satellite verification |
| **2. Solar & Battery Optimization** | **Mark Fahim** | **Ahmed Fouad** | Python 3D shading + optimal BESS siting engine & 4 scale GeoJSONs |
| **3. 3D UI/UX & Prototype** | **Shahed Saad Alhaj** | **Ahmed Fouad** | Executive 3D web dashboard (Deck.gl / PyDeck) + Carpooling diagram |
| **4. Market Validation & Outreach** | **Carlos Emad** | **Abdullah Saad** | Cairo solar EPC sanity checks, resident survey & EGBC/NGO quotes |
| **5. Business Model & Video Direction** | **Ahmed Fouad** | **Mark Fahim, Shahed Saad Alhaj** | Calibrated pilot financials, real-world B-roll & final ≤ 6:00 video |

## Role 1: Geospatial & Data Pipeline
*Lead:* **Abdullah Saad** | *Contributors:* **Carlos Emad, Mark Fahim**

* **Primary Objective:** Own the 3D building dataset, CRS accuracy, OSM constraints, and imagery verification.
* **Action Checklist:**
  1. Select **1 recognizable New Cairo pilot compound** (e.g., in the 5th Settlement near GUC) plus a **3-house street cluster** *(Abdullah + Carlos)*.
  2. Clip `1.shp` / `2.shp` in QGIS and reproject to **EPSG:32636**; export clean GeoJSON with `id`, `footprint_m2`, and `height_m` *(Abdullah + Mark)*.
  3. Overlay the 3D footprints on **Esri World Imagery**, **Google Street View**, and recent **Sentinel-2** imagery to confirm construction status and visually justify the **60% Cairo roof usability factor** *(Abdullah + Carlos)*.
  4. Extract OpenStreetMap **roads (`highway`)**, **parking (`amenity=parking`)**, and **transformers (`power=transformer`)** via Overpass API so the optimization engine receives clean constraint layers *(Mark + Abdullah)*.

## Role 2: Solar & Battery Optimization
*Lead:* **Mark Fahim** | *Contributor:* **Ahmed Fouad**

* **Primary Objective:** Build the Python spatial scoring engine that powers the 3D simulation.
* **Action Checklist:**
  1. Pull Greater Cairo solar yield and hourly temperature benchmarks from **PVGIS v5.3** (`1,876.77 kWh/kWp/yr` SARAH3) and **NASA POWER** *(Mark)*.
  2. Build **Stage 1 (Roof Pool Selector):** Use Spencer/NOAA solar angles, Faiman cell thermal model, and 108-ray `cKDTree` neighbor `height_m` shading to exclude heavily shadowed rooftops *(Mark + Ahmed)*.
  3. Build **Stage 2 (Optimal Battery Placement):** Run 8,760h Water-Filling LFP dispatch, then compute the constrained Weber `(lat, lon)` inside open/parking ground minimizing weighted cable distance within 25m of an access road and `<= 3.0%` IEC voltage drop *(Mark + Ahmed)*.
  4. Export five clean GeoJSON layers matching the UI schema: `1_house`, `3_houses`, `10_cluster`, `al_dyar_compound`, and `district_heatmap`.

## Role 3: 3D UI/UX & Interactive Prototype
*Lead:* **Shahed Saad Alhaj** | *Contributor:* **Ahmed Fouad**

* **Primary Objective:** Turn the geospatial outputs into a sleek, executive-grade 3D web prototype (strictly adult/utility-focused, zero gamification).
* **Action Checklist:**
  1. Build a live browser interface (**MapLibre GL JS + Deck.gl** or **Streamlit + PyDeck**) featuring *(Shahed + Ahmed)*:
     * **3D Extruded Buildings:** Colored from red (shaded/excluded) to green (selected for the Roof Pool).
     * **Animated Energy Arcs:** Visual lines routing power from selected solar rooftops → optimal shared battery hub → participating buildings.
     * **4-Scale Toggle Bar:** Instant switch between `1 House` | `3 Houses` | `Compound` | `District`.
     * **Financial & Impact KPI Panel:** Updates total kWp, BESS kWh, CAPEX, payback years, annual savings, and CO₂ avoided per selection.
  2. Create one clean visual diagram explaining **"Carpooling for Rooftops"** for the opening 45 seconds of the video *(Shahed)*.

## Role 4: Market Validation & Outreach
*Lead:* **Carlos Emad** | *Contributor:* **Abdullah Saad**

* **Primary Objective:** Gather real-world evidence from Egyptian solar installers, compound residents, and sustainability organizations. *(Use `Roof_Pooling_Outreach_Contacts_Directory.pdf`.)*
* **Action Checklist:**
  1. **Solar EPC Sanity Check (2–3 calls/emails):** Contact **Egyptian Solar Energy Systems Co.** (5th Settlement), **SolarizEgypt**, and **Sun Valley** to validate Cairo EGP/kWp costs, 60% roof usability, and compound cabling assumptions *(Carlos + Abdullah)*.
  2. **Customer Discovery Poll (15–25 Greater Cairo respondents):** Launch the 4-question survey (Section 3 below) among compound residents and homeowners to prove willingness to join a zero-CAPEX shared pool *(Carlos + Abdullah)*.
  3. **Ecosystem Feedback (1–2 calls):** Reach out to **Egypt Green Building Council (EGBC)** or **Greenish Egypt** for a brief validation quote or Tarsheed green-building alignment insight to showcase on screen.

## Role 5: Business Model, Financials & Video Direction
*Lead:* **Ahmed Fouad** | *Contributors:* **Mark Fahim, Shahed Saad Alhaj**

* **Primary Objective:** Finalize the pilot financial case, business model narrative, and direct a tight, high-energy max 6-minute video.
* **Action Checklist:**
  1. Calibrate the financial calculations from `Roof_Pooling_Business_Financial_Report.pdf` to your exact New Cairo pilot compound (exact kWp, BESS kWh, 5.1–6.6 yr payback, 16.8%–22.6% IRR, and 3-year SaaS + EPC + EaaS P&L) *(Ahmed + Mark)*.
  2. Capture **real-world B-roll footage** (15–20 seconds of real New Cairo roofs, shaded street buildings, and compound facades) plus crisp camera clips of teammates speaking in real time *(Ahmed + Shahed)*.
  3. Direct, edit, and time-check the final video with clean UI screen-recordings so it lands between **5:20 and 5:45** (safely under the 6:00 limit) *(Ahmed + Shahed + Mark)*.

---

# 3. Customer & Market Validation Blueprint

Most hackathon teams skip customer validation completely. Gathering just three concrete proof points dramatically elevates your **Business & Operational Feasibility (25%)** score.

## 3.1 Four-Question Resident & Homeowner Survey

Share this short Google Form / WhatsApp poll with 15–25 Greater Cairo homeowners and compound residents:

1. **Monthly Electricity Tier:** *Does your household consume above 650–1,000 kWh/month during summer (2.40–2.74 EGP/kWh bracket)?* (`Yes` / `No` / `Not sure`)
2. **Solo CAPEX Barrier:** *Would you personally pay 300,000+ EGP upfront to install solar panels and a home battery on your own roof?* (`Yes` / `No — too expensive` / `My roof is shaded or shared`)
3. **Roof Pooling Demand (Zero-CAPEX EaaS):** *If a compound/operator installed panels only on the sunniest roofs with a shared battery—cutting your electricity bill by ~20% with zero upfront cost—would you opt in?* (`Yes` / `Maybe` / `No`)
4. **Roof-Host Incentive:** *If your building has an unobstructed sunny roof, would you host solar panels in exchange for a 10% monthly electricity/HOA bill credit?* (`Yes` / `Maybe` / `No`)

> [!TIP]
> <strong>How to Present Validation in Your Video:</strong> Put a clean 10-second bar chart on screen showing <em>"80%+ rejected 300k+ EGP solo upfront cost, while 75%+ opted into a 20%-discount shared pool"</em> alongside a real quote/screenshot from a Cairo solar EPC confirming your CAPEX and roof-usability numbers.

---

# 4. Four-Phase Execution Timeline

| Sprint Phase | Core Focus | Key Milestones & Handoffs |
| :--- | :--- | :--- |
| **Phase 1: Lock Scope & Start Outreach** *(First 24 Hours)* | Pilot selection, shapefile clipping, and immediate outreach | **Abdullah (with Carlos & Mark)** locks and clips the New Cairo compound + 3-house zone; **Carlos & Abdullah** send Wave-1 EPC emails/calls and launch the resident survey immediately; **Mark, Shahed & Ahmed** freeze the GeoJSON schema. |
| **Phase 2: Engine & Prototype Build** *(Middle Sprint)* | Python 3D scoring + interactive 3D UI + survey collection | **Mark (with Ahmed)** generates the 4 pre-computed GeoJSON layers (`1_house`, `3_houses`, `compound`, `district`); **Shahed (with Ahmed)** builds the 3D Deck.gl/PyDeck viewer and KPI sidebar; **Carlos & Abdullah** compile EPC & survey proof. |
| **Phase 3: Integration & Field B-Roll** *(Pre-Submission)* | Live UI verification + real-world video capture | Full end-to-end test across all 4 scales; **Ahmed, Shahed & Mark** align financial KPIs in the UI and record real Cairo rooftop/compound B-roll + teammate clips. |
| **Phase 4: Final Video Edit & QA** *(Final Review)* | Pacing, audio clarity, and rubric compliance check | **Ahmed (with Shahed & Mark)** assembles final cut; whole team verifies **total duration ≤ 6:00** (target **5:20–5:45**), clear audio, readable 3D visuals, and explicit justification for every chosen roof and battery spot. |

---

# 5. Minute-by-Minute 6-Minute Winning Video Script

> [!NOTE]
> <strong>Pacing Rule:</strong> Start directly with the hook at <strong>0:00</strong>—no title-card countdowns or "Hello everyone, today we will present..." intros. Keep each segment tight and visual.

| Timestamp | Segment & Speaker Focus | Visuals On Screen | Key Message to Deliver |
| :--- | :--- | :--- | :--- |
| **0:00 – 0:40** | **The Problem & "Carpooling" Hook** *(Ahmed / Team)* | Quick Cairo rooftop B-roll (shaded low roofs next to tall towers, water tanks) + tariff graphic (**2.74–2.79 EGP/kWh**) | Why solo rooftop solar fails in Cairo—and how **Roof Pooling** works like carpooling for sunlight, roofs, and batteries. |
| **0:40 – 1:45** | **Ground-Truth & Market Validation** *(Abdullah & Carlos)* | 3D footprints overlaid on **Esri World Imagery** (60% usability check) + resident survey chart + Cairo solar EPC feedback quote | Proves your data handles outdated imagery/roof clutter and proves real Cairo residents and installers want this model. |
| **1:45 – 3:15** | **Live 3D Geospatial Engine Demo** *(Mark & Shahed)* | **Live screen-recording** of your 3D web prototype toggling **1 House → 3 Houses → 10 Buildings → Al Dyar Compound → District Heatmap** | Show 3D neighbor-shading exclusions, top pooled roofs lighting up green, 24h Water-Filling dispatch, and the shared BESS snapping to open ground within 25m of roads. |
| **3:15 – 4:45** | **Business Model & Financial Proof** *(Ahmed & Mark)* | Clean animated cash-flow split on the **493.2 kWp Compound EaaS Deal** + **3-Year SaaS/Design P&L** | Show **23.3% lower CAPEX**, **6.21–6.61 yr payback**, **16.96%–18.03% IRR**, **20% resident savings**, **10% host lease credit**, and **< 500 kW** EgyptERA compliance. |
| **4:45 – 5:35** | **Impact & Scalable Future** *(Whole Team)* | **123–509 tons CO₂/yr avoided**, 2–4°C rooftop cooling, evening peak relief (`-25.1%`), and all 5 teammates on camera | Close with how Roof Pooling scales from one New Cairo compound to rooftops across Greater Cairo. |
