# Executive Summary & Role 1 Scope

This technical report documents the complete execution, empirical verification, and downstream engineering handoff of **Workstream 1: Geospatial & Data Pipeline** for **Roof Pooling (GIW26 Geospatial Innovation Hackathon — Track 2: Climate Change, Renewable Energy & Circular Economy)**. All workflows strictly enforce the approved competition scope combining **Track 2A (Pooled Rooftop Solar PV)** and **Track 2B (Shared Liquid-Cooled LFP Battery Energy Storage)** for Greater Cairo, excluding unapproved EV charging or gamification mechanics.

> [!IMPORTANT]
> <strong>Role Ownership & Team Coordination:</strong> Workstream 1 was executed under Lead <strong>Abdullah Saad</strong> with active geospatial and optimization integration from Contributors <strong>Carlos Emad</strong> and <strong>Mark Fahim</strong>. Upstream outputs directly parameterize Role 2 (3D Shading &amp; BESS Siting Optimization, Lead: Mark Fahim) and Role 3 (3D Interactive Prototype, Lead: Shahed Saad Alhaj).

Previous baseline drafts relied on OpenStreetMap (`OSM`) building footprints paired with deterministic synthetic height estimates because OSM contained **0.0%** building elevation tags in New Cairo. In this completed Role 1 sprint, the entire geospatial stack was upgraded onto the **Official GIW26 Greater Cairo 3D GlobalBuildingAtlas (`1.shp` / `1.dbf`)** dataset, cross-validated against **Overture Maps 2026-11-18.0** and **OpenStreetMap**, ground-truthed against **Sentinel-2 L2A** optical telemetry and **Esri World Imagery**, checked for structural cabinet siting stability using **Copernicus DEM** slope grids, and compiled into the live 5-scale 3D engine (`app/data/scenarios.json`).

| Verification Layer | Data Source / Endpoint | Spatial Scope Covered | Key Quantitative Finding | Pipeline Status |
| :--- | :--- | :--- | :--- | :--- |
| **3D Building Massing** | Official GBA `1.shp` + `1.dbf` (`EPSG:3857`) | Greater Cairo (**2,443,431** bldgs); Pilot BBox (**12,779**) | **100.0%** height completeness; **9,361** habitable in Pilot BBox | **Verified & Deployed** |
| **Al Dyar Discovery** | Official GBA vs. OpenStreetMap | Al Dyar Compound (`way 251573210`) | **894** habitable GBA roofs (**204,415.9 m²**) vs. **123** OSM (**31,865.4 m²**) | **6.4x Footprint Upgrade** |
| **Multi-Source Audit** | Overture Maps `2026-11-18.0` (`part-00191`) | Pilot BBox (**9,869** bldgs) | **0 of 9,869 (0.0%)** have real height; only **3** have floor count | **Cross-Validated** |
| **Optical Currency** | Microsoft Planetary Computer Sentinel-2 L2A | MGRS Tile `36RUU` (New Cairo) | **5** cloud-free scenes (< 5% cloud); latest **2026-12-03 (2.98%)** | **Current (2026 Q4)** |
| **Terrain & Slope** | Copernicus DEM (Open-Meteo Elevation API) | Al Dyar (8x8 grid) + 5th Settlement (6x6 grid) | **100.0%** of grid cells <= **5.0°** slope (max **3.35°** / **3.39°**) | **Zero Slope Blockers** |
| **Solar & Climate** | Live PVGIS v5.3 (`SARAH3`) + NASA POWER | 30.005° N, 31.465° E (26° tilt) | **1,876.77 kWh/kWp/yr** yield; **45.49 °C** peak (Jun 2024) | **Bankable Inputs** |

---

# 2. Study Area Definition & Coordinate Reference System Architecture

## 2.1 Target Pilot Zones in New Cairo

To demonstrate genuine multi-scale pooling (from an individual shaded villa to an entire gated compound and surrounding district), Role 1 established a unified WGS 84 analysis bounding box covering New Cairo / 5th Settlement (`[31.4280° E, 30.0020° N, 31.4800° E, 30.0240° N]`, approximately **5.0 km x 2.44 km**), encompassing two complementary urban typologies:

1. **Al Dyar Compound (`OSM way 251573210`, 128.41 ha, center ~ 30.0156° N, 31.4675° E):** A low-rise gated residential villa and townhouse compound bounded by dense internal perimeter roads (**42,230.5 m** intersecting inside the compound parcel; **85,525.5 m** across **438** ways in the broader Al Dyar corridor extract), green belt gardens, and multi-unit club/service structures. Because Al Dyar operates unified compound infrastructure under EgyptERA Circular 3/2023 self-consumption principles (**< 500 kW** license-exempt threshold), it forms our primary flagship EaaS pilot.
2. **5th Settlement Mixed Residential Cluster (Block `251573566` + Adjacent 3-Block Zone + Services Area `252625179`, center ~ 30.0099° N, 31.4366° E):** Higher-density apartment blocks and mid-rise villas adjacent to mapped surface parking bays and community grass/garden open utility parcels. This site grounds Scale 1 (`1_house`), Scale 2 (`3_houses`), and Scale 3 (`10_cluster`), while combining with Al Dyar for Scale 5 (`district_heatmap`).

## 2.2 Three-Stage CRS Pipeline (`EPSG:3857 -> EPSG:4326 -> EPSG:32636`)

The official Greater Cairo `GlobalBuildingAtlas` shapefile (`1.shp`) is distributed in **Web Mercator (`EPSG:3857`)**, while interactive browser deck.gl visualization and Sentinel-2 / Copernicus DEM APIs require geographic **WGS 84 (`EPSG:4326`)**, and metric area, volume, solar shadow raycasting, and cable trenching calculations strictly require **WGS 84 / UTM Zone 36N (`EPSG:32636`)**.

> [!WARNING]
> <strong>Critical Metric Distortion Risk in Web Mercator:</strong> Computing rooftop areas directly in raw <code>EPSG:3857</code> shapefile coordinates at New Cairo's latitude (φ = 30.01° N) introduces a systematic linear scale factor of sec(φ) = 1 / cos(30.01°) ≈ 1.1548 and an areal inflation factor of sec²(φ) = 1 / cos²(30.01°) ≈ 1.3335 — an artificial <strong>+33.3% overestimation</strong> of available roof area and solar kWp capacity.

To guarantee zero distortion without heavy native GIS binary dependencies in automated CI environments, Role 1 implemented exact inverse Spherical Mercator reprojection followed by the **Snyder Transverse Mercator ellipsoidal series expansion** (`a = 6,378,137.0 m`, `1/f = 298.257223563`, central meridian 33° E, false easting 500,000 m, scale factor 0.9996) in Python (`scripts/role1_extract_gba_3d.py` and `scripts/build_pilot_geojson.py`). Benchmark validation against existing `EPSG:32636` coordinates verified residual agreement (**-3.18 m, +1.22 m** centroid shift corresponding strictly to official GBA vs. OSM polygon geometry refinement) and zero systemic scaling error. Every building footprint polygon is exported in both `WGS 84` (for MapLibre/Deck.gl) and exact planar `UTM Zone 36N` meters (for QGIS verification and physics calculations).

---

# 3. Official GlobalBuildingAtlas 3D Extraction & Filtering Pipeline

## 3.1 Bandwidth-Efficient HTTP 206 Partial Extraction (`1.shp` & `1.dbf`)

The official GIW26 **Cairo Layers** Google Drive repository hosts the Greater Cairo 3D LoD1 shapefile pair `1.shp` (**363,951,428 bytes / 347.1 MB**) and `1.dbf` (**1,981,622,735 bytes / 1,890.0 MB**), along with `2.shp` covering latitudes south of 30.0008° N. Across Cairo, `1.shp` spans lat `[29.9991°, 30.3524°]`, lon `[30.8048°, 31.8555°]` and contains **2,443,431 3D building records**.

Downloading the nearly **1.9 GB** `.dbf` attribute table in full is slow and unnecessary for a localized New Cairo pilot. In `scripts/role1_extract_gba_3d.py`, we implemented a direct binary shapefile & dBase IV reader (`EPSG:3857` bounding-box stream scanner without GDAL/OGR dependency):

1. **Full Spatial Clip on `1.shp`:** Streamed the cached 363,951,428-byte `1.shp` locally (cached outside Git), inverse-projected polygon ring vertices to `WGS 84`, tested intersection with `[31.4280°, 30.0020°, 31.4800°, 30.0240°]`, and isolated **12,779 matching record indices** (`rec_idx`) out of 2,443,431 (**0.52%** of Greater Cairo).
2. **Coalesced HTTP Byte-Range Fetch on `1.dbf`:** Read the 193-byte `.dbf` header (`nrec = 2,443,431`, `hlen = 193`, `rlen = 811 bytes`; fields `source(C,254)`, `id(C,254)`, `region(C,254)`, `height(N,24)`, `var(N,24)`). Sorted matching `rec_idx` byte offsets and coalesced nearby spans within **128 KB gaps** (up to **4.0 MB** max range span) into **19 HTTP 206 Partial Content range requests**.
3. **96.9% Bandwidth Reduction & Plus Code Record Alignment Proof:** Only **59.24 MB** of `.dbf` byte spans were fetched over the network instead of 1,890.0 MB, retrieving **100.0% (12,779 / 12,779)** valid LoD1 height and variance attributes in seconds. Decoding **1,476** Google Open Buildings Plus Code IDs (`gba_id`) in Al Dyar and comparing against `1.shp` polygon centroids confirmed **5.28 m** median offset (P95 **8.73 m**, max **13.05 m**), mathematically proving zero off-by-one record misalignment between `.shp` and `.dbf`.

## 3.2 Raw vs. Habitable Building Filtering (`H >= 2.5 m` & `A >= 40 m²`)

Inspecting raw `GlobalBuildingAtlas` predictions revealed small low-lying machine detections (**0.01 m – 2.4 m** height or **< 40 m²** area) corresponding to courtyard gazebos, perimeter security booths, carport canopies, and rooftop clutter detections mistakenly segmented as standalone footprints. Including these non-habitable polygons would artificially depress neighborhood mean height and inflate roof counts.

Role 1 enforced a strict engineering **Habitable Structural Filter (`height_m >= 2.5 m` AND `area_m2 >= 40.0 m²` in `EPSG:32636`)** before solar optimization while preserving the raw layers for transparency and ground-truthing:

| Spatial Subset | Raw Count | Source Mix (google / ms) | Excluded Artifacts | Habitable (H>=2.5, A>=40) | Raw -> Habitable Mean Height | Habitable Footprint (UTM 36N) | Usable Area (60% Factor) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Al Dyar Compound** | 1,506 | 1,476 / 30 | 612 (40.6%) | **894** | 4.68 m -> **6.59 m** | 204,415.9 m² | 122,649.5 m² |
| **5th Settlement Blk 251573566** | 248 | 247 / 1 | 58 (23.4%) | **190** | 5.85 m -> **6.97 m** | 57,194.1 m² | 34,316.5 m² |
| **5th Settlement 3-Block Cluster** | 727 | 725 / 2 | 130 (17.9%) | **597** | 6.52 m -> **7.44 m** | 177,244.5 m² | 106,346.7 m² |
| **Full New Cairo Pilot BBox** | 12,779 | 12,599 / 180 | 3,418 (26.7%) | **9,361** | 5.90 m -> **7.24 m** | 2,709,990.5 m² | 1,625,994.3 m² |

Additional official `GlobalBuildingAtlas` statistical quantiles verified in `data/role1_geospatial/gba_extraction_summary.json` and `overture_vs_gba_vs_osm_audit.json`:

* **Al Dyar Habitable Distribution:** Median height **6.80 m**, P90 **8.06 m**, max **11.07 m**; raw height variance `var` mean **1.20 m** / median **0.96 m**; raw compound volume **1,426,228.4 m³**.
* **Block 251573566 Habitable Distribution:** Median height **7.32 m**, P90 **8.32 m**, max **9.13 m**; raw height variance `var` mean **1.10 m** / median **0.88 m**; raw volume **427,313.1 m³**.
* **5th Settlement 3-Block Cluster Habitable Distribution:** Median height **7.61 m**, P90 **8.85 m**, max **10.49 m**; raw height variance `var` mean **1.47 m** / median **1.30 m**; raw volume **1,373,040.6 m³**.
* **Pilot BBox Habitable Distribution:** Median height **7.38 m**, P90 **9.10 m**, max **20.42 m**; raw height variance `var` mean **1.80 m** / median **1.29 m**; raw volume **21,334,826.1 m³**.

## 3.3 Legacy OSM Spatial Join (`gba_heights_override.csv`)

To maintain backward compatibility with earlier CSV-keyed financial scripts (`audit_real_pilot.py`), `role1_extract_gba_3d.py` executed a ray-casting Point-in-Polygon (PiP) + nearest-centroid spatial join matching every legacy OSM building ID to its authoritative `GlobalBuildingAtlas` record (`gba_heights_override.csv`, **41.3 KB**):

* **Al Dyar OSM Join (123 records):** **123 / 123 (100.0%)** matched via exact Point-in-Polygon intersection.
* **5th Settlement 3-Block OSM Join (291 records):** **291 / 291 (100.0%)** matched (**201** exact PiP + **90** nearest-centroid fallback across split parcel rows), achieving **414 / 414** total spatial linkage.

---

# 4. Multi-Source Cross-Validation: GlobalBuildingAtlas vs. Overture Maps vs. OSM

Role 1 implemented `scripts/role1_verify_layers.py` to benchmark three independent building datasets across the exact same New Cairo bounding box (`data/role1_geospatial/overture_vs_gba_vs_osm_audit.json`), directly testing the viability of public open cloud repositories as substitutes or validators for the official competition LoD1 shapefile.

We streamed Overture Maps Foundation release **2026-11-18.0** (`part-00191` cloud GeoParquet) using PyArrow with bounding-box predicate pushdown, yielding **9,869 building footprints** in the pilot bbox (**Microsoft ML Buildings:** 6,192, **OpenStreetMap:** 2,137, **Google Open Buildings:** 1,540).

| Empirical Audit Metric | Official GBA (Habitable) | Official GBA (Raw) | Overture Maps 2026-11-18.0 | OpenStreetMap (OSM) |
| :--- | :---: | :---: | :---: | :---: |
| **Pilot BBox Building Count** | **9,361** | 12,779 | 9,869 | Partial coverage |
| **Al Dyar Compound Count** | **894** | 1,506 | 1,252 | 123 |
| **Block 251573566 Count** | **190** | 248 | 206 | 103 |
| **Al Dyar Roof Footprint** | **204,415.9 m²** | 226,305.0 m² | N/A (unfiltered mix) | 31,865.4 m² |
| **Block 251573566 Footprint** | **57,194.1 m²** | 60,062.5 m² | N/A | 34,363.3 m² |
| **Real Height Completeness** | **100.0%** | **100.0%** | **0.0%** (0 / 9,869; 3 floors) | **0.0%** (0 / 414) |

Two decisive engineering conclusions emerge from this cross-validation:

1. **OSM Severely Under-Maps Gated Compounds:** In Al Dyar Compound, volunteer OSM contributors mapped only **123 buildings (31,865.4 m²)**, missing more than 85% of the gated estate interior. Official GBA unlocks **894 habitable buildings (204,415.9 m²)** — **6.4x more real roof area** (7.1x raw), revealing sufficient clean unshaded roof surface to size a full **490 kWp** Circular 3/2023 microgrid using only the compound's **top 15 highest-scoring buildings** rather than straining across smaller residential villas.
2. **Overture Maps Cannot Replace Official GBA Heights:** Although Overture Maps `2026-11-18.0` contains rich modern footprint geometry (1,252 polygons in Al Dyar and 206 in Block 251573566), exactly **0 out of 9,869 features (0.0%)** carry a real `height` attribute in New Cairo (with only **3** buildings populated with `num_floors`). Official Greater Cairo `GlobalBuildingAtlas` is therefore irreplaceable for true 3D solar shadow casting.

---

# 5. Satellite Imagery Currency & Rooftop Clutter Ground-Truthing

## 5.1 Sentinel-2 L2A Temporal Currency Audit (Planetary Computer STAC)

To confirm that polygon extractions and roof-clearing assumptions reflect the active urban fabric rather than outdated construction imagery, `scripts/role1_verify_layers.py` queried Microsoft Planetary Computer STAC (`https://planetarycomputer.microsoft.com/api/stac/v1/search`, collection `sentinel-2-l2a`) across the pilot bounding box with **< 5%** cloud filtering (`data/role1_geospatial/sentinel2_currency_audit.json`). Five live cloud-free scenes were verified on MGRS tile `36RUU` with **0.0% nodata**:

| Sentinel-2 L2A Scene ID | Acquisition UTC | Platform | Tile | Cloud Cover | Solar Zenith / Azimuth |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `S2C_MSIL2A_20261203T083321_R021_T36RUU_20261203T120932` | 2026-12-03T08:33:21Z | Sentinel-2C | 36RUU | **2.9831%** | 54.42° / 162.31° |
| `S2B_MSIL2A_20261118T083139_R021_T36RUU_20261118T123356` | 2026-11-18T08:31:39Z | Sentinel-2B | 36RUU | **0.0039%** | 51.37° / 162.61° |
| `S2C_MSIL2A_20261024T083021_R021_T36RUU_20261024T121205` | 2026-10-24T08:30:21Z | Sentinel-2C | 36RUU | **3.8329%** | 44.17° / 160.00° |
| `S2B_MSIL2A_20261019T082939_R021_T36RUU_20261019T123214` | 2026-10-19T08:29:39Z | Sentinel-2B | 36RUU | **2.1430%** | 42.55° / 158.93° |
| `S2A_MSIL2A_20260916T083521_R021_T36RUU_20260916T132413` | 2026-09-16T08:35:21Z | Sentinel-2A | 36RUU | **0.0027%** | 31.87° / 147.04° |

## 5.2 High-Resolution Esri World Imagery Registration & 60% Clutter Proof

Sentinel-2 (10 m multispectral GSD) confirms recent urban stasis (**< 0.004%** cloud on 2026-11-18 and current December winter solar zeniths 51.37°–54.42°), while sub-meter RGB **Esri World Imagery** (Z16 and Z18 mosaics generated by `scripts/role1_generate_figures.py`) visually validates polygon edge registration and Cairo rooftop clutter.

<div style="page-break-inside: avoid; text-align: center;">
<img src="file:///C:/Users/Ahmed/roof-pooling-giw26/docs/figures/fig1_al_dyar_esri_gba_3d.png" style="max-height: 112mm; width: auto; max-width: 100%; border: 1px solid #E6DAC4; border-radius: 4px; margin: 2mm auto; display: block;" />
<p style="text-align: left;"><em>Figure 1: Al Dyar Compound Esri Z16 satellite mosaic covering the full 128.41 ha boundary (including the western residential wing) overlaid with Official GlobalBuildingAtlas footprints (894 habitable buildings color-coded by LoD1 height, 612 filtered low artifacts outlined, OSM internal roads, and candidate 303.0 m ASL BESS pad). Visual inspection confirms ~1–2 m roof alignment accuracy across the compound.</em></p>
</div>

Figure 2 zooms to Z18 sub-meter resolution inside **5th Settlement Block 251573566**. Direct aerial inspection proves why flat 100% gross footprint calculations are bankability traps in Greater Cairo: real roofs routinely house **elevated cylindrical water storage tanks, concrete stairwells, satellite dishes, split-AC condensers, and deep structural parapet walls** casting internal micro-shadows. Retaining a conservative **0.60 (60%) Usable Roof Area Multiplier** (**10 m² / kWp** tilted string array spacing) keeps only clean perimeter-setback usable areas (for example, 274 m² net on a 456 m² GBA roof at H = 6.2 m).

<div style="page-break-inside: avoid; text-align: center;">
<img src="file:///C:/Users/Ahmed/roof-pooling-giw26/docs/figures/fig2_5th_settlement_esri_clutter_groundtruth.png" style="max-height: 108mm; width: auto; max-width: 100%; border: 1px solid #E6DAC4; border-radius: 4px; margin: 2mm auto; display: block;" />
<p style="text-align: left;"><em>Figure 2: Sub-meter Esri Z18 aerial close-up of 5th Settlement Block 251573566 showing real rooftop obstructions (stairwell bulkheads, water tanks, HVAC units, and parapets) alongside Official GBA 3D height and 60% net usable roof area annotations.</em></p>
</div>

---

# 6. Terrain Safety (Copernicus DEM) & OSM Physical Siting Constraints

## 6.1 Copernicus DEM Slope & Elevation Audit

Ground-mounted or pad-mounted shared Liquid-Cooled LFP Battery Energy Storage (**40–490 kWh**) requires civil foundation stability (**slope <= 5.0°** engineering safety threshold to avoid expensive retaining walls or flood-pooling excavation). `scripts/role1_verify_layers.py` sampled **Copernicus DEM** elevations across regular grids over both pilot sites via Open-Meteo Elevation API and computed central finite-difference terrain slopes on exact metric `EPSG:32636` spacings (`data/role1_geospatial/terrain_elevation_slope_audit.json`):

| Terrain / Slope Metric (Copernicus DEM) | Al Dyar Compound (8x8, 64 pts) | 5th Settlement Blk (6x6, 36 pts) | Engineering Acceptance Criteria |
| :--- | :---: | :---: | :--- |
| **Grid Spacing (dx x dy)** | 175.0 m x 215.3 m | 90.7 m x 102.0 m | Fine sub-compound terrain mesh |
| **Elevation Range (m ASL)** | **283.0 – 327.0 m** (mean 307.0 m) | **276.0 – 291.0 m** (mean 282.4 m) | Gentle natural plateau grade |
| **Total Site Relief** | 44.0 m across full 128.41 ha estate | 15.0 m across block | No sheer escarpments |
| **Computed Slope Range** | **0.65° – 3.35°** (mean 1.69°, P90 2.25°) | **0.42° – 3.39°** (mean 1.60°, P90 2.33°) | **Pass (<= 5.0° pad spec)** |
| **Cells Meeting <= 5.0° Safety** | **100.0%** (64 / 64) | **100.0%** (36 / 36) | Zero grading blockers |
| **Audited Candidate Pad** | **303.0 m ASL** (30.014684, 31.469696) | **283.0–285.0 m ASL** (30.0067, 31.4351) | Road-adjacent flat utility setbacks |

<div style="page-break-inside: avoid; text-align: center;">
<img src="file:///C:/Users/Ahmed/roof-pooling-giw26/docs/figures/fig3_gba_height_and_terrain_analytics.png" style="width: 100%; height: auto; border: 1px solid #E6DAC4; border-radius: 4px; margin: 2mm auto; display: block;" />
<p style="text-align: left;"><em>Figure 3: Two-panel analytics confirming (Left) bimodal habitable height distributions in Al Dyar (mean 6.59 m) vs. 5th Settlement (mean 6.97 m) driving inter-building shading geometry, and (Right) Copernicus DEM slope distribution proving 100.0% of all sampled points lie safely below the 5.0° BESS concrete pad threshold.</em></p>
</div>

## 6.2 OSM Road Corridors, Open Utility Zones & Honest Power Grid Gap

To prevent Stage 2 optimization (`find_optimal_bess_site`) from placing battery enclosures inside private residences, swimming pools, or inaccessible courtyards, `role1_verify_layers.py` standardized OpenStreetMap physical corridors into metric `EPSG:32636` GeoJSONs (`osm_constraints_summary.json`):

* **`roads_utm36n.geojson` (721.9 KB):** **2,007 road segments** spanning **85,525.5 m** in the Al Dyar corridor extract (**42,230.5 m** inside the compound parcel boundary) and **181,366.1 m** in the 5th Settlement extract. All Stage 2 BESS pads are strictly constrained to **<= 25.0 m** from mapped road corridors for forklift maintenance access and fire truck clearance (**0.0 m** roadside setback achieved in all pooled scenarios).
* **`open_parking_zones_utm36n.geojson` (6.2 KB):** **15 open polygons** totaling **39,059.0 m²** (**garden:** 27,851.4 m², **grass:** 5,436.3 m², **parking:** 3,770.8 m², **swimming_pool:** 2,000.5 m²) used to exclude water bodies while scoring setback and parking bay proximity.

> [!WARNING]
> <strong>Honest Data Gap — Medium-Voltage Transformer &amp; Substation Coordinates:</strong> A multi-mirror Overpass API query targeting <code>power=transformer</code> and <code>power=substation</code> across three endpoints (<code>overpass-api.de</code>, <code>overpass.kumi.systems</code>, and <code>overpass.private.coffee</code>) succeeded cleanly via <code>overpass.private.coffee</code> (HTTP 200, <code>status: ok</code>) and empirically confirmed <strong>0 mapped features</strong> in the study bounding box. Point-of-Common-Coupling (PCC) tie-in coordinates inside private gated estates remain an explicit field survey deliverable requiring the compound developer's CAD / North Cairo Electricity Distribution Company (<code>NCEDC</code>) utility single-line diagram prior to final EPC trenching.

---

# 7. Downstream Handoff: Upgraded 3D Engine & Multi-Scale Scenarios

Following Role 1 data validation, `scripts/build_pilot_geojson.py` and `app/index.html` were upgraded to ingest official `GlobalBuildingAtlas` 3D GeoJSONs (`H >= 2.5 m, A >= 40 m²`), preserve exact `gba_id` and uncertainty `height_var` metadata, resolve live Copernicus DEM elevations from `terrain_elevation_slope_audit.json`, and model Cairo (30.01° N) **December 21 azimuth-specific wall-to-wall winter solar shadow casting** across SE (135°, 21.3°), S (180°, 36.6°), and SW (225°, 21.3°) sun positions (`app/data/scenarios.json`, **1,954.3 KB**).

In `al_dyar_compound`, Stage 2 candidate selection filters out merged multi-parcel footprints (`> 900 m²`) and noisy height predictions (`height_var > 2.0 m`), pooling **15 clean single-building unshaded roofs** (**2.85 m – 8.42 m** height, `height_var <= 1.94 m`, **8,164.9 m²** pooled roof footprint) totaling **489.8 kWp** (**490 kWp** rounded, remaining safely below the **< 500 kW EgyptERA Circular 3/2023 limit**).

| Scenario Scale Key | Scope & Host Pool | Solar & Shared BESS Spec | Shading / Geospatial Metric | Financial & Regulatory Output |
| :--- | :--- | :--- | :--- | :--- |
| **`1_house`** | 1 focus (`#1548345`, `8G2H2C5Q+999G`) + 5 neighbors | 8.0 kWp (Solo Est.) / 10 kWh Home Pack | **34.7% GBA Shading Penalty** (3.67 +/- 1.15 m, 80.6 m²) | 316,000 EGP CAPEX; 7.6–9.6 yrs payback; Pooling Recommended |
| **`3_houses`** | 3 bldgs / **2 pooled hosts** | **34.9 kWp** / 40 kWh Shared LFP | Roadside Pad (31.435088, 30.006702), **283.0 m ASL** (0.0 m road) | 1,185,000 EGP CAPEX; 6.19–7.34 yrs; 177,947 EGP/yr savings |
| **`10_cluster`** | 10 bldgs / **5 pooled hosts** | **117.8 kWp** / 120 kWh Shared LFP | Max cluster shade 0.0%; Pad (31.435762, 30.006635), **285.0 m ASL** | -23.3% CAPEX (3.60M EGP); 5.68–6.63 yrs; Law 87/2015 Exempt |
| **`al_dyar_compound`** | **894 habitable GBA** / **15 pooled hosts** | **490 kWp** (`489.8`) / 490 kWh Liquid LFP | 41 shaded roofs (max 36.0%); Pad (31.469696, 30.014684), **303.0 m ASL** | 13.68M EGP; 6.12–6.85 yrs EaaS; 513,146 EGP/yr resident savings |
| **`district_heatmap`** | **1,491 habitable GBA** (597 5th St. + 894 Al Dyar) | **21,796 kWp Bankable** / 21,796 kWh VPP | 1,252 high-ROI hosts; 76 shaded roofs (max 36.0%) | 40.91M kWh/yr yield; 22,498 tCO2/yr; SaaS B2B Pipeline |
