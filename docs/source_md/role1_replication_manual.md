# Role 1: QGIS Workflow, GeoJSON Schema Contract & Replication Manual

> [!IMPORTANT]
> <strong>Handoff Purpose &amp; Scope:</strong> This replication manual standardizes every dataset, file path, GeoJSON schema key, QGIS 3D visualization workflow (Shot 03), and Python execution command produced by <strong>Workstream 1: Geospatial &amp; Data Pipeline</strong> (Lead: Abdullah Saad; Contributors: Carlos Emad, Mark Fahim) for downstream engineering by <strong>Mark Fahim (Role 2)</strong> and <strong>Shahed Saad Alhaj (Role 3)</strong>.

---

# 1. Complete Repository Data Inventory

All curated Role 1 deliverables live inside `data/role1_geospatial/`, `docs/figures/`, and `scripts/`. Raw source shapefiles exceeding Git limits (`1.shp` at 347.1 MB and full `.dbf` byte spans) remain cached outside the repository (`gba_cache/1.shp`), while lightweight clipped GeoJSON layers, CSV joins, and JSON verification audits are versioned directly in Git.

## 1.1 Geospatial Vector & Tabular Datasets (`data/role1_geospatial/`)

| Filename | CRS | Records / Scope | Size | Role / Purpose |
| :--- | :---: | :--- | :---: | :--- |
| `al_dyar_gba_3d_utm36n.geojson` | `EPSG:32636` | 1,506 raw GBA footprints (894 habitable) | 856.0 KB | QGIS 3D Shot 03 & metric physics |
| `al_dyar_gba_3d_wgs84.geojson` | `EPSG:4326` | 1,506 raw GBA footprints | 865.9 KB | Deck.gl Al Dyar scenario input |
| `fifth_settlement_gba_3d_utm36n.geojson` | `EPSG:32636` | 248 raw GBA footprints (190 habitable) | 140.5 KB | Block 251573566 metric QGIS layer |
| `fifth_settlement_gba_3d_wgs84.geojson` | `EPSG:4326` | 248 raw GBA footprints | 141.9 KB | Scales 1–3 web 3D engine input |
| `fifth_settlement_3blocks_gba_3d_wgs84.geojson` | `EPSG:4326` | 727 raw GBA footprints (597 habitable) | 411.2 KB | 3-Block cluster for District Heatmap |
| `new_cairo_pilot_gba_3d_wgs84.geojson` | `EPSG:4326` | 12,779 raw GBA (9,361 habitable) | 7,217.4 KB | Full Pilot BBox master layer |
| `roads_utm36n.geojson` | `EPSG:32636` | 2,007 OSM road LineStrings | 721.9 KB | BESS <= 25 m roadside access check |
| `open_parking_zones_utm36n.geojson` | `EPSG:32636` | 15 open utility/garden/pool polygons | 6.2 KB | Setback scoring & pool exclusion |
| `gba_heights_override.csv` | Tabular | 414 matched legacy OSM building rows | 41.3 KB | Backward-compatible CSV join |

## 1.2 Verification Audits, Figures & Pipeline Scripts

| Artifact Path | Size | Verified Contents |
| :--- | :---: | :--- |
| `data/role1_geospatial/gba_extraction_summary.json` | 2.8 KB | Full GBA quantile stats + `414/414` OSM join logs |
| `data/role1_geospatial/overture_vs_gba_vs_osm_audit.json` | 2.5 KB | GBA (incl. 3-Blocks) vs. Overture `2026-11-18.0` vs. OSM |
| `data/role1_geospatial/sentinel2_currency_audit.json` | 2.0 KB | 5 live `< 5%` cloud Sentinel-2 L2A scenes (`36RUU`) |
| `data/role1_geospatial/terrain_elevation_slope_audit.json` | 5.6 KB | Copernicus DEM `8x8` & `6x6` grids (`100% <= 5.0°`) |
| `data/role1_geospatial/osm_constraints_summary.json` | 0.6 KB | Road lengths, zone areas, multi-mirror Overpass check |
| `docs/figures/fig1_al_dyar_esri_gba_3d.png` | 4,422.4 KB | Full 128.4 ha Esri Z16 Al Dyar GBA + 303.0 m BESS |
| `docs/figures/fig2_5th_settlement_esri_clutter_groundtruth.png` | 1,629.1 KB | Esri Z18 clutter proof (water tanks & stairwells) |
| `docs/figures/fig3_gba_height_and_terrain_analytics.png` | 187.3 KB | Height density & DEM slope safety dual histogram |
| `scripts/role1_extract_gba_3d.py` | 20.0 KB | `1.shp` clip + HTTP 206 `1.dbf` partial extractor |
| `scripts/role1_verify_layers.py` | 19.7 KB | Overture, STAC Sentinel-2, Copernicus DEM & OSM |
| `scripts/role1_generate_figures.py` | 15.8 KB | Automated Esri mosaic tile stitcher & 300-DPI plots |
| `scripts/build_pilot_geojson.py` | 26.2 KB | Compiles Role 1 layers -> `app/data/scenarios.json` |

---

# 2. Role 1 to Role 2 & Role 3 Schema Contract

Upstream building layers store all **raw** clipped footprints so analysts can audit excluded non-building detections transparently. Downstream optimization (`build_pilot_geojson.py` -> `load_gba_geojson()`) **must apply the habitable filter (`height_m >= 2.5` AND `area_m2 >= 40.0`)** before solar sizing or shadow raycasting.

## 2.1 Building GeoJSON Feature Properties (`*_gba_3d_*.geojson`)

| Property Key | Type & Units | Definition & Downstream Contract Rule |
| :--- | :--- | :--- |
| `rec_idx` | `int` | 0-based shapefile record index in `1.shp`; primary numeric ID |
| `gba_id` | `string` | Official GlobalBuildingAtlas source identifier (Plus Code or MS ID) |
| `gba_source` | `string` | Originating ML footprint provider (`"google"` or `"ms"`) |
| `gba_region` | `string` | ISO country code (`"EGY"`) |
| `height_m` | `float (m)` | Official LoD1 building roof height; filter `>= 2.5` for solar hosts |
| `height_var` | `float (m)` | Official GBA height variance/uncertainty; host filter prefers `<= 2.0` |
| `area_m2` | `float (m²)` | Exact shoelace footprint area in `EPSG:32636` meters; filter `>= 40.0` |
| `usable_m2` | `float (m²)` | Net PV array area = `area_m2 * 0.60` (40% Cairo rooftop clutter deduction) |
| `volume_m3` | `float (m³)` | Building prism volume = `area_m2 * height_m` |
| `perimeter_m` | `float (m)` | Polygon exterior ring length in `EPSG:32636` meters |
| `lon`, `lat` | `float (°)` | Centroid coordinates in `EPSG:4326` |
| `utm_e`, `utm_n` | `float (m)` | Exact Snyder Transverse Mercator easting & northing (`EPSG:32636`) |
| `zone_tag` | `string` | Site identifier (`"al_dyar_compound"`, `"fifth_settlement"`, etc.) |

## 2.2 Constraint Layers & App Scenario Contract (`scenarios.json`)

* **Road Corridor Contract (`roads_utm36n.geojson`):** Each `LineString` carries `osm_id` (`int`), `site` (`"al_dyar"` or `"fifth_settlement"`), `highway` (`string` OSM class), and `length_m` (`float`, meters). Stage 2 BESS pads reject locations `> 25.0 m` from road vertices.
* **Open Utility & Exclusion Zones (`open_parking_zones_utm36n.geojson`):** Each `Polygon` carries `osm_id`, `site`, `zone_type` (`"garden"`, `"parking"`, `"grass"`, or `"swimming_pool"`), and `area_m2`. Role 2 grants a priority bonus to road-adjacent garden/parking edges and excludes swimming pools and building footprints (`dist < radius_b + 6.0 m`).
* **3D Web App Payload (`app/data/scenarios.json`, 1,954.3 KB):** Top-level keys are `metadata` (`location`, `pvout_kwh_kwp_yr`, `tmax_peak_c`, `crs_calc`, `heights_mode`, `dem_check`) and `scenarios` (ordered list of 5 objects: `1_house`, `3_houses`, `10_cluster`, `al_dyar_compound`, `district_heatmap`). Each building feature exposed to Deck.gl includes `id`, `gba_id`, `role` (`pooled_host`, `offtaker`, `shaded_excluded`, `context_neighbor`, `high_roi`, `medium_roi`, `shaded`), `height_m`, `height_var`, `area_m2`, `usable_m2`, `kwp_potential`, `shading_loss_pct`, `annual_kwh_potential`, `est_demand_kwh`, `solar_score`, and `height_source`.

---

# 3. Step-by-Step QGIS 3D Visual Verification Guide (Shot 03)

To produce the high-impact native QGIS Desktop 3D extruded compound render required for **Shot 03 of the competition pitch video** (or independent judge GIS inspection), execute the following exact steps in QGIS 3.28+:

1. **Configure Metric Project CRS (`EPSG:32636`):** Open a blank QGIS project. Click the bottom-right CRS button and set the project CRS to **`EPSG:32636` (WGS 84 / UTM zone 36N)**. Never leave the project in `EPSG:3857` when verifying roof areas or distances.

2. **Add Basemap & Standardized Role 1 Layers:**
    - Load **XYZ Tiles -> Esri World Imagery** or **Google Maps Streets** (`https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}`, per the official GIW26 QGIS guide).
    - Drag and drop `data/role1_geospatial/al_dyar_gba_3d_utm36n.geojson` (and optionally `roads_utm36n.geojson` + `open_parking_zones_utm36n.geojson`) directly into the Layers panel. All `*_utm36n.geojson` files embed explicit `urn:ogc:def:crs:EPSG::32636` metadata; for the 5th Settlement close-up, load `fifth_settlement_gba_3d_utm36n.geojson`.

3. **Apply the Habitable Query Filter:** Right-click the GBA layer -> **Filter...** and enter:

```sql
"height_m" >= 2.5 AND "area_m2" >= 40.0
```

4. **Style 2D/3D Building Symbology:** Open **Layer Properties -> Symbology -> Graduated** on Value `"height_m"` (using 3 classes: Low `2.5–6.0 m`, Mid `6.0–8.0 m`, Tall `>= 8.0 m`). Keep a dark crisp stroke width (`0.3 mm`) so individual villa outlines pop clearly.

5. **Enable Native QGIS 3D Extrusion:**
    - Switch to **Layer Properties -> 3D View** and change dropdown from *No Symbols* to **Single Symbol**.
    - Click the data-defined override icon next to **Extrusion** -> **Field type: height_m** (sets extrusion directly from Official `GlobalBuildingAtlas` heights in meters, `Base height = 0`).
    - Click **OK**, then open **View -> 3D Map Views -> New 3D Map View**. Tilt the camera (`Ctrl + Drag`) to ~45°–55° looking north over Al Dyar Compound to capture clean **Shot 03** footage showing taller 8–11 m unshaded buildings next to lower shaded villas.

---

# 4. Automated Python End-to-End Reproduction Commands

All pipelines run in standard Python 3 without requiring proprietary ESRI licenses or heavy GDAL/QGIS binary installs. From the repository root (`roof-pooling-giw26/`), run steps 1–4 in order:

```powershell
# Step 1: Clip 1.shp & partial HTTP 206 Range fetch 1.dbf
python -u scripts/role1_extract_gba_3d.py

# Step 2: Run Overture, Sentinel-2, Copernicus DEM & OSM audits
python -u scripts/role1_verify_layers.py

# Step 3: Render 300-DPI satellite & analytics figures
python -u scripts/role1_generate_figures.py

# Step 4: Compile 5-scale scenarios.json for Deck.gl & financial checks
python -u scripts/build_pilot_geojson.py
```

To inspect the upgraded 3D prototype locally after Step 4:

```powershell
cd app
python -m http.server 8080
# Open http://localhost:8080 in Microsoft Edge or Google Chrome
```

> [!NOTE]
> <strong>Portable Cache Note:</strong> Because <code>1.shp</code> (347.1 MB) exceeds standard Git repository thresholds, <code>role1_extract_gba_3d.py</code> resolves <code>GBA_CACHE_DIR</code> (defaulting to a local <code>.gba_cache/</code> directory excluded via <code>.gitignore</code>) and streams only 59.24 MB of coalesced byte spans from <code>1.dbf</code>. Downstream users reproducing Scenarios 4–5 only need Step 4, as all clipped Role 1 GeoJSONs are already committed inside <code>data/role1_geospatial/</code>.

---

# 5. Data Quality Guardrails & Judge Technical Q&A Defense

* **Question 1 — Why use Official GlobalBuildingAtlas (`1.shp`) instead of Overture Maps or OpenStreetMap alone?**
  Empirical cross-validation across our `9,869`-building Overture Maps `2026-11-18.0` extract and `414`-building OSM extract proves **`0.0%` real building height completeness** in both public datasets for New Cairo. Furthermore, OSM misses over 85% of Al Dyar Compound's structures (`123` OSM buildings vs. **`894` habitable GBA buildings**, a **`6.4x` roof area upgrade**). Official GBA provides **100.0%** height and uncertainty attributes.
* **Question 2 — How do you prevent Web Mercator area inflation distortion?**
  Raw `1.shp` coordinates use `EPSG:3857`, which stretches horizontal areas by `1 / cos²(30.01°) = +33.35%` in New Cairo. Both `role1_extract_gba_3d.py` and `build_pilot_geojson.py` inverse-project vertices to `EPSG:4326` and project to **`EPSG:32636` (WGS 84 / UTM Zone 36N)** using exact Snyder Transverse Mercator ellipsoidal formulas before computing shoelace areas or shading distances.
* **Question 3 — Why filter out `612` Al Dyar polygons below `2.5 m` or `40 m²`, and apply an additional `60%` usable roof multiplier?**
  Sub-meter Esri Z18 aerial checks confirm that polygons `< 2.5 m` or `< 40 m²` represent security booths, gazebos, and canopies, while full-sized residential roofs still contain concrete stairwell bulkheads, water storage tanks, HVAC units, and parapets (`fig2`). Filtering artifacts (`9,361` habitable out of `12,779` raw in Pilot BBox) plus a **`0.60` net factor** (`10 m²/kWp`) avoids overpromising unbuildable roof space. Additionally, `al_dyar_compound` excludes footprints `> 900 m²` or `height_var > 2.0 m` so its **15 pooled hosts (`489.8 kWp`)** are clean, structurally sound single roofs.
* **Question 4 — How do you prove the shared BESS pad sites are physically buildable?**
  OSM corridor intersections enforce **`<= 25 m` road access** (`0.0 m` road setback in all scenarios), open-zone geometry excludes pools (`2,000.5 m²`), and **Copernicus DEM** finite-difference grids (`8x8` across full `128.41 ha` Al Dyar, max `3.35°`; `6x6` 5th Settlement, max `3.39°`) confirm **`100.0%` of terrain points lie `<= 3.39°` slope** (well below the **`<= 5.0°` civil pad threshold**), with live pad elevations `283.0–303.0 m ASL`. Medium-voltage transformer tie-in coordinates remain flagged as requiring developer single-line CAD diagrams after live multi-mirror Overpass querying (`overpass.private.coffee`, HTTP 200) confirmed `0` internal substation features.
