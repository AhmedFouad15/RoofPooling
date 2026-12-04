# Roof Pooling: Complete Data Sources & Technical Implementation Guide

> Building a defensible geospatial solar-and-battery optimization engine requires six clean data layers: 3D building geometry, solar irradiance and sun position, recent imagery for ground-truthing, street and utility networks, terrain elevation, and Egyptian demand/tariff baselines. Every dataset below is open-access and ready for immediate integration.

## Executive Overview

To implement **Roof Pooling** across any user selection—from 1 house or 3 neighboring buildings up to a full compound or Greater Cairo district—your technical pipeline must solve two spatial problems:

1. **Supply & Shading (Where solar panels belong):** Requires 3D building footprints + heights, Cairo solar irradiance/sun angles, and recent aerial/street imagery to verify roof usability.
2. **Demand & Battery Placement (Where the shared BESS belongs):** Requires building volumes/population density, Egyptian load curves, OpenStreetMap roads/parking/transformers, and terrain slope checks.

> [!IMPORTANT]
> <strong>Coordinate Reference System (CRS) Rule:</strong> Keep incoming web tiles and APIs in <strong>EPSG:4326</strong> (WGS 84) or <strong>EPSG:3857</strong> (Web Mercator) for display, but always reproject your Greater Cairo analysis layers into <strong>EPSG:32636 (WGS 84 / UTM Zone 36N)</strong> before computing roof areas (m²), shadow lengths (m), or cable distances (m).

> [!NOTE]
> <strong>Production Pipeline Implementation Note:</strong> While the guide below illustrates standard open-source libraries such as `pvlib` and `OSMnx`, the shipped production scripts (`scripts/role1_verify_layers.py`, `scripts/role2_solar_stage1.py`, `scripts/role2_bess_stage2.py`) implement Spencer/NOAA solar geometry + Faiman thermal modeling + `scipy.spatial.cKDTree` 108-ray shading and direct Overpass API queries directly with zero `pvlib`/`osmnx` runtime dependencies.

| Pipeline Layer | Primary Recommended Resource | Backup / Cross-Check Source | Format / Access Method | Cost |
| :--- | :--- | :--- | :--- | :--- |
| **1. 3D Buildings & Heights** | Greater Cairo GlobalBuildingAtlas (Prepared Drive Shapefiles) | Overture Maps (GeoParquet) / Google Open Buildings 2.5D | `.shp` / `.geojson` / DuckDB S3 | Free |
| **2. Solar Irradiance & PV Yield** | PVGIS v5.3 API (`PVGIS-SARAH3`) | Global Solar Atlas GeoTIFFs / NASA POWER API | REST JSON / GeoTIFF | Free (No key) |
| **3. 3D Shadow Simulation** | `pvlib` (`solarposition`) + Shapely | QGIS **UMEP** Plugin / GRASS `r.sun` | Python / QGIS Processing | Free |
| **4. Imagery & Currency Check** | Copernicus Sentinel-2 L2A (5-day) + Esri World Imagery | Mapillary Street-Level / Google Earth Dates | `dataspace.copernicus.eu` / XYZ Tiles | Free |
| **5. Roads, Parking & Power Grid** | OpenStreetMap via `OSMnx` / Overpass | Geofabrik Egypt Bulk Extract (`.osm.pbf`) | GeoDataFrame / `.gpkg` | Free |
| **6. Terrain & Slope Safety** | Copernicus DEM GLO-30 (30m) | NASA SRTM 30m | OpenTopography API / GeoTIFF | Free |
| **7. Demand, Tariffs & Carbon** | EgyptERA Tariffs + Building Volume + WorldPop Egypt | World Bank `energydata.info` (Egypt EPM) | CSV / GeoTIFF / Benchmark Curves | Free |

---

# 1. 3D Building Footprints & Estimated Heights

This is the backbone of Roof Pooling. Footprints give you roof geometry and area; heights give you **neighbor shading** and **3D building volume** (your spatial proxy for electricity demand).

## 1.1 Primary Dataset: Greater Cairo 3D GlobalBuildingAtlas (Hackathon-Provided)

* **Prepared Greater Cairo Shapefiles (Recommended Start):** Download `1.shp`, `2.shp`, and `Borders.shp` (~3.1 GB extracted) directly from the organizer-shared Google Drive folder:
  `https://drive.google.com/drive/folders/1p-Ms0bCX5wUOHQMmtt-wevfwfxZjw1jL?usp=sharing`
* **Native CRS:** EPSG:3857 (reproject to **EPSG:32636** in QGIS or GeoPandas for area/distance math).
* **Key Attributes:** Polygon geometry + numeric building `height` field inside the accompanying `.dbf` files.
* **Raw GlobalBuildingAtlas Tiles (If expanding outside the prepared boundary):**
  * Repository & Docs: `https://github.com/zhu-xlab/GlobalBuildingAtlas`
  * Northern Cairo Tile (`e030_n35_e035_n30`) & Southern Cairo Tile (`e030_n30_e035_n25`) hosted on Hugging Face (`zhu-xlab/GBA.ODbLPolygon` and `zhu-xlab/GBA.LoD1`), joined with `produce_lod1.py` (~13 GB raw inputs).

## 1.2 Alternative & Cross-Validation Building Datasets

If you want faster cloud querying for small neighborhoods, missing new-build footprints, or multi-year height validation:

* **Overture Maps Buildings (GeoParquet / DuckDB):** Combines Microsoft Building Footprints, OpenStreetMap, and Google footprints into cloud-native GeoParquet. Pull any Cairo bounding box in seconds via CLI or DuckDB:

```bash
pip install overturemaps
overturemaps download --bbox=31.40,29.96,31.55,30.06 -f geoparquet --type=building -o new_cairo_buildings.parquet
```

* **Google Open Buildings 2.5D Temporal (`GOOGLE/Research/open-buildings-temporal/v1`):** Hosted in Google Earth Engine (`sites.research.google/open-buildings/`). Provides annual building presence, counts, and estimated heights (2016–2023) at 4m effective resolution derived from Sentinel-2.
* **Microsoft Global ML Building Footprints:** Over 11 million footprints covering Egypt (`github.com/microsoft/GlobalMLBuildingFootprints`) accessible via quadkey index or Planetary Computer STAC.

---

# 2. Solar Irradiance, Sun Position & 3D Shadow Modeling

To prove **why** specific roofs are selected over shaded neighbors, combine real Cairo solar radiation data with solar-geometry shadow modeling.

## 2.1 PVGIS v5.3 API (Free, No API Key Required)

The European Commission’s **PVGIS v5.3** API uses the `PVGIS-SARAH3` satellite radiation database covering Africa and Egypt. It returns both hourly solar radiation and ready-to-use hourly PV power output (`P`).

* **Hourly Time-Series Endpoint:** `https://re.jrc.ec.europa.eu/api/v5_3/seriescalc`
* **Summary Monthly/Annual Endpoint:** `https://re.jrc.ec.europa.eu/api/v5_3/PVcalc`
* **Sample Request for New Cairo (1 kWp, optimal ~26° tilt, 14% system losses):**

```text
https://re.jrc.ec.europa.eu/api/v5_3/seriescalc?lat=30.0074&lon=31.4913&outputformat=json&raddatabase=PVGIS-SARAH3&pvcalculation=1&peakpower=1&loss=14&angle=26&aspect=0
```

## 2.2 Global Solar Atlas (World Bank / ESMAP / Solargis)

* **Portal:** `https://globalsolaratlas.info/` (Country Downloads → Egypt) and `https://datacatalog.worldbank.org/` (*Egypt - Solar irradiation and PV power potential map*).
* **Included GeoTIFF Layers (EPSG:4326, CC BY 4.0):** `GHI` (Global Horizontal Irradiation, ~2,103 kWh/m²/yr in Cairo), `PVOUT` (~1,803–1,805 kWh/kWp/yr), `DNI`, `DIF`, and `OPTA` (optimal module tilt).
* **Use Case:** Sample the `PVOUT` GeoTIFF raster onto each building’s centroid in QGIS/Python for instant citywide yield scoring.

## 2.3 NASA POWER API (Hourly Irradiance & Ambient Temperature)

Ambient air temperature (`T2M`) matters for both **solar panel thermal derating** and **LFP battery thermal enclosure sizing** during 40°C+ Cairo summer afternoons.

* **Endpoint:** `https://power.larc.nasa.gov/api/temporal/hourly/point`

```python
import requests

url = "https://power.larc.nasa.gov/api/temporal/hourly/point"
params = {
    "parameters": "ALLSKY_SFC_SW_DWN,T2M",
    "community": "RE",
    "longitude": 31.4913,
    "latitude": 30.0074,
    "start": "20250101",
    "end": "20251231",
    "format": "JSON",
}
data = requests.get(url, params=params, timeout=30).json()
```

## 2.4 3D Shadow Modeling Libraries & QGIS Plugins

* **Python (`pvlib` + `shapely`):** Use `pvlib.solarposition.get_solarposition(times, lat, lon)` to get sun elevation and azimuth across winter solstice (Dec 21, worst-case long shadows) and summer solstice (Jun 21). Project each taller building’s shadow polygon along the opposite azimuth by `shadow_length = delta_height / tan(sun_elevation)` and compute the unshaded fraction of neighboring roofs.
* **QGIS GUI Alternative:** Install the **UMEP** (*Urban Multi-scale Environmental Predictor*) plugin from the QGIS Plugin Manager and run its **Shadow Generator** on a rasterized Digital Surface Model (DSM) of your 3D buildings, or use **GRASS `r.sun`** inside the QGIS Processing Toolbox.

---

# 3. Imagery Currency & Rooftop Clutter Verification

In your team meeting, you correctly identified a crucial data risk: *static maps may not reflect newly built floors or rooftop clutter (water tanks, AC units, stairwells).* Combining three free verification layers eliminates that blind spot.

| Verification Layer | Source / Platform | Resolution / Cadence | What It Solves |
| :--- | :--- | :--- | :--- |
| **Recent Optical Imagery** | Copernicus Data Space Ecosystem (`dataspace.copernicus.eu`) — Sentinel-2 Level-2A | 10m resolution, updated **every ~5 days** | Confirms whether a building or compound parcel is completed or still under construction |
| **High-Res Aerial Rooftops** | **Esri World Imagery** (QGIS XYZ Tile connection) | Sub-meter aerial / satellite | Visual ground-truthing of rooftop water tanks, domes, HVAC units, and usable flat space |
| **Street-Level Facades** | **Mapillary** (`mapillary.com` QGIS Plugin / API) & Google Street View | Crowdsourced street photos | Verifies actual floor counts against 3D height estimates |

**QGIS XYZ Tile URLs (Add under Browser Panel → XYZ Tiles → New Connection):**

```text
Esri World Imagery:
https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}

Google Maps Streets (from Hackathon Guide):
https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}
```

> [!TIP]
> <strong>Hackathon Demo Tip:</strong> In your 6-minute video, explicitly show your 3D GlobalBuildingAtlas roofs overlaid on <strong>Esri World Imagery</strong> (and/or a recent Sentinel-2 check) to demonstrate that your system applies a realistic <strong>60% Cairo Roof Usability Factor</strong> and filters out cluttered or under-construction roofs.

---

# 4. Streets, Parking, Land Use & Electrical Grid Infrastructure

To place the **shared battery hub** safely and minimize underground cable losses, you need vector layers of roads, open parking/utility spaces, building exclusion zones, and nearby transformers.

## 4.1 OpenStreetMap via Geofabrik & OSMnx

* **Bulk Egypt Download (Offline QGIS / PostGIS):** `https://download.geofabrik.de/africa/egypt.html` (`egypt-latest.osm.pbf` and `egypt-latest-free.gpkg.zip`, updated daily).
* **Targeted Extraction via Python (`OSMnx`) / Overpass (`overpass-turbo.eu`):** Query only your pilot compound or Cairo district bounding box to avoid API timeouts:

```python
import osmnx as ox

# Define bounding box or place (e.g., New Cairo / Fifth Settlement)
place = "New Cairo, Cairo Governorate, Egypt"

roads = ox.features_from_place(place, tags={"highway": True})
parking = ox.features_from_place(place, tags={"amenity": "parking"})
open_land = ox.features_from_place(place, tags={"landuse": ["grass", "recreation_ground", "commercial"]})
transformers = ox.features_from_place(place, tags={"power": ["transformer", "substation"]})
```

## 4.2 How Each OSM Tag Drives Battery Siting Constraints

| OSM Tag | Role in Battery Placement Algorithm | Constraint Rule |
| :--- | :--- | :--- |
| **`building=*`** | Hard exclusion mask | Shared BESS cannot be placed inside an existing residential footprint |
| **`amenity=parking` / open `landuse`** | Candidate placement zones | Prefer parking edges, compound utility pads, or shaded carports |
| **`highway=*`** | Accessibility & routing constraint | Candidate BESS site must sit within 15–25m of a drivable service road for maintenance and fire safety; cable runs can follow road corridors |
| **`power=transformer` / `substation`** | Grid tie-in preference | Bonus score for proximity to existing compound electrical kiosks/transformers |

---

# 5. Terrain Elevation, Slope & Flood-Pocket Filtering

Flat roofs and ground-level battery cabinets require basic terrain sanity checks so a centralized battery is never sited on steep terrain or in a low-lying rainwater accumulation pocket.

* **Dataset:** **Copernicus DEM GLO-30** (30-meter global Digital Surface Model, European Space Agency).
* **Portal:** `https://opentopography.org/` (Select Region → draw bounding box over Greater Cairo → GeoTIFF) or via the **OpenTopography REST API** (free API key):

```text
https://portal.opentopography.org/API/globaldem?demtype=COP30&west=31.10&south=29.90&east=31.65&north=30.20&outputFormat=GTiff&API_Key=YOUR_API_KEY
```

* **QGIS / Python Usage:** Compute terrain slope (`gdaldem slope`) and reject ground-level BESS candidate sites where slope exceeds ~5° or elevation sits at a local depression relative to surrounding streets.

---

# 6. Electricity Demand, Tariffs & Population Baselines

Because individual household smart-meter CSVs in Egypt are not publicly open due to privacy, build a **transparent three-part demand estimator**:

## 6.1 Spatial Occupancy & Load Proxy

* **3D Building Volume:** `footprint_area_m2 × height_m` estimates gross floor area and number of apartments/units per building.
* **WorldPop Egypt (100m Resolution):** Download unconstrained or constrained Egypt gridded population GeoTIFFs from `https://www.worldpop.org` or Humanitarian Data Exchange (`https://data.humdata.org`) to calibrate residential density across different Greater Cairo districts.

## 6.2 Egyptian Load Shape (Evening Peak Calibration)

* **Peak Timing:** Egyptian residential load profiles peak sharply between **7:00 PM and 11:00 PM** in summer due to air conditioning and lighting—which is precisely why **shared battery storage** is essential alongside midday solar.
* **Macro & Curve Sources:** **MOEE / EEHC Annual Reports** (`moee.gov.eg`), the World Bank **Egypt Electricity Planning Model (EPM)** on `https://energydata.info/`, and published academic Egyptian Typical Daily Load Curves (TDLC).

## 6.3 Official Tariffs, Carbon Factor & Regulations

* **Tariffs & Circulars:** Official **EgyptERA** portal (`https://egyptera.org/`) — Residential Tier 7 (>1,000 kWh flat: **2.74 EGP/kWh**), Commercial (>1,000 kWh: **2.79 EGP/kWh**), Law No. 87 of 2015 (<500 kW license exemption), and Self-Consumption framework.
* **Carbon Displacement Factor:** **~0.55 kg CO₂e / kWh** (0.53–0.56 kg CO₂e/kWh Egypt grid mix).

---

# 7. Recommended Implementation Stack & Quick-Start Workflow

To take **Roof Pooling** from raw files to a working 3D hackathon demo without drowning in setup overhead, use this lean stack:

| Stage | Recommended Tools | Concrete Output |
| :--- | :--- | :--- |
| **1. Data Prep & Clipping** | **QGIS 3.x** + **GDAL / `ogr2ogr`** | Clip `1.shp` / `2.shp` to 1 pilot neighborhood/compound + OSM layers in **EPSG:32636** |
| **2. Spatial Scoring & Optimization** | **Python:** `geopandas`, `shapely`, `pvlib`, `scipy.optimize`, `osmnx`, `requests` | GeoJSON with each building’s `usable_m2`, `shaded_pct`, `solar_kwp`, `est_demand_kwh`, `in_pool` flag + optimal `(lat, lon)` for the shared BESS |
| **3. Interactive 3D Front-End** | **MapLibre GL JS** + **Deck.gl** (`GeoJsonLayer` 3D extrusion + `ArcLayer` energy flows) *or* **PyDeck / Streamlit** | Browser dashboard where users select 1 house, 3 houses, or a compound and watch roofs + battery placement + ROI update live |

> [!NOTE]
> <strong>Minimum Viable Demo Scope:</strong> You do not need to run hourly shading across all 3 million Greater Cairo buildings at once. Pre-process one recognizable <strong>New Cairo / Fifth Settlement</strong> zone (or GUC-adjacent compound) plus a <strong>3-house cluster</strong> and a <strong>district heatmap</strong>—that gives your 6-minute video sub-second responsiveness across every scale.
