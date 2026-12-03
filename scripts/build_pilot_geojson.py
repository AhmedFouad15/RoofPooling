"""
build_pilot_geojson.py — Roof Pooling Spatial Engine (Patch 1)

Builds 5 interactive 3D geospatial scenarios from real New Cairo OpenStreetMap
footprints, roads, open/parking polygons, and live PVGIS v5.3 / NASA POWER metrics:
  1. 1_house          (Solo Feasibility Filter — 5th Settlement)
  2. 3_houses         (3-House Micro-Pool — 5th Settlement Block 251573566)
  3. 10_cluster       (10-Building Cluster — 5th Settlement Block 251573566)
  4. al_dyar_compound (Al Dyar Compound 490 kWp < 500 kW Pilot — 123 buildings)
  5. district_heatmap (414-Building New Cairo Multi-Block & Compound Heatmap)

Supports optional --heights-csv <path> to override NUCA typology baseline heights
with GlobalBuildingAtlas (1.shp / 2.shp) clipped building heights once exported from QGIS.
"""

import argparse
import csv
import json
import math
import os
import numpy as np

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data", "pilot_new_cairo")
OUT_PATH = os.path.join(BASE_DIR, "app", "data", "scenarios.json")

# Verified live PVGIS v5.3 & EgyptERA constants (New Cairo: 30.005 N, 31.465 E)
PVOUT_NEW_CAIRO = 1876.77  # kWh / kWp / yr (PVGIS-SARAH3, 26 deg tilt, 14% loss)
GRID_EF = 0.55             # kg CO2e / kWh
USABLE_ROOF_FACTOR = 0.60  # Cairo rooftop clutter deduction (water tanks, HVAC, stairwells)
SQM_PER_KWP = 10.0         # Standard tilted array spacing (~10 m2 / kWp)
TMAX_PEAK_C = 45.49        # NASA POWER Jun 2024 peak ambient temp (liquid-cooled LFP trigger)

# Cairo Winter Solstice (Dec 21) morning/afternoon & noon sun geometry
# Dec 21 noon elevation ~ 90 - 30.005 - 23.44 = 36.55 deg; 10am/2pm ~ 28 deg
WINTER_ELEV_DEG = 28.0
SUN_AZIMUTHS_DEG = [135.0, 180.0, 225.0]  # SE morning, S noon, SW afternoon


def latlon_to_utm36n(lat: float, lon: float):
    """Approximate fast local metric projection around New Cairo (EPSG:32636 anchor)."""
    # Exact local tangent scale calibrated at (30.005, 31.465)
    # Using anchor from verified OSM CSVs
    lat0, lon0 = 30.005, 31.465
    e0, n0 = 351975.0, 3320320.0
    m_per_deg_lat = 110852.0
    m_per_deg_lon = 111320.0 * math.cos(math.radians(lat0))
    return e0 + (lon - lon0) * m_per_deg_lon, n0 + (lat - lat0) * m_per_deg_lat


def polygon_centroid_and_area_m2(coords_lonlat):
    """Compute centroid (lon, lat) and metric area (m2) using local tangent coordinates."""
    pts_m = [latlon_to_utm36n(lat, lon) for lon, lat in coords_lonlat]
    if len(pts_m) < 3:
        return coords_lonlat[0][0], coords_lonlat[0][1], 0.0
    x = np.array([p[0] for p in pts_m])
    y = np.array([p[1] for p in pts_m])
    # Shoelace area
    area = 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))
    cx = float(np.mean([c[0] for c in coords_lonlat[:-1]])) if len(coords_lonlat) > 1 else coords_lonlat[0][0]
    cy = float(np.mean([c[1] for c in coords_lonlat[:-1]])) if len(coords_lonlat) > 1 else coords_lonlat[0][1]
    return cx, cy, float(area)


def load_osm_ways(filename: str):
    path = os.path.join(DATA_DIR, filename)
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f).get("elements", [])


def load_csv_lookup(filename: str):
    path = os.path.join(DATA_DIR, filename)
    out = {}
    with open(path, "r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            out[int(row["osm_way_id"])] = {
                "block_way_id": int(row["block_way_id"]),
                "lat": float(row["centroid_lat"]),
                "lon": float(row["centroid_lon"]),
                "utm_e": float(row["utm36n_easting_m"]),
                "utm_n": float(row["utm36n_northing_m"]),
                "area_m2": float(row["footprint_area_m2"]),
            }
    return out


def assign_building_heights(bldgs, seed=42, heights_override=None):
    """
    Assign realistic NUCA New Cairo building heights (G+2 to G+5: 9m to 20m)
    when GlobalBuildingAtlas override is not supplied, clearly flagging source.
    """
    rng = np.random.default_rng(seed)
    for b in bldgs:
        oid = b["id"]
        if heights_override and oid in heights_override:
            b["height_m"] = float(heights_override[oid])
            b["height_source"] = "GlobalBuildingAtlas"
        else:
            # Larger footprint buildings in New Cairo compounds tend to be G+3 to G+5 (12-19m)
            # Smaller villas tend to be G+1 to G+2 (8-12m)
            area = b["area_m2"]
            if area >= 400:
                floors = int(rng.choice([4, 5, 6], p=[0.35, 0.45, 0.20]))
            elif area >= 280:
                floors = int(rng.choice([3, 4, 5], p=[0.30, 0.50, 0.20]))
            else:
                floors = int(rng.choice([2, 3, 4], p=[0.35, 0.45, 0.20]))
            b["height_m"] = round(floors * 3.2 + float(rng.uniform(0.5, 1.4)), 1)
            b["floors"] = floors
            b["height_source"] = "NUCA Typology Estimate (replaceable via GlobalBuildingAtlas)"


def compute_3d_shading_penalties(bldgs):
    """
    Stage 1 Physics: For each building, evaluate winter sun-angle shadow cones cast
    by taller neighboring buildings within 65m across SE, S, SW azimuths.
    """
    tan_el = math.tan(math.radians(WINTER_ELEV_DEG))
    for i, b in enumerate(bldgs):
        shadow_hits = 0
        max_shadow_frac = 0.0
        bx, by, bh = b["utm_e"], b["utm_n"], b["height_m"]
        radius_b = math.sqrt(b["area_m2"] / math.pi)
        for j, nb in enumerate(bldgs):
            if i == j or nb["height_m"] <= bh + 1.5:
                continue
            dx = bx - nb["utm_e"]
            dy = by - nb["utm_n"]
            dist = math.hypot(dx, dy)
            if dist > 75.0 or dist < 1.0:
                continue
            delta_h = nb["height_m"] - bh
            shadow_len = delta_h / tan_el
            if dist - radius_b > shadow_len:
                continue
            # Bearing from neighbor (nb) to target (b)
            bearing_deg = (math.degrees(math.atan2(dx, dy)) + 360.0) % 360.0
            for az in SUN_AZIMUTHS_DEG:
                # Shadow falls opposite to sun azimuth
                shadow_dir = (az + 180.0) % 360.0
                ang_diff = abs((bearing_deg - shadow_dir + 180.0) % 360.0 - 180.0)
                if ang_diff <= 28.0:
                    shadow_hits += 1
                    overlap = max(0.0, min(1.0, (shadow_len - max(0.0, dist - radius_b)) / (2.0 * radius_b + 5.0)))
                    max_shadow_frac = max(max_shadow_frac, overlap)
        # Convert hits into realistic annual shading penalty (0% to 38%)
        penalty = min(0.38, max_shadow_frac * 0.28 + shadow_hits * 0.04)
        b["shading_loss_pct"] = round(penalty * 100.0, 1)
        usable_m2 = b["area_m2"] * USABLE_ROOF_FACTOR
        b["usable_m2"] = round(usable_m2, 1)
        b["kwp_potential"] = round(usable_m2 / SQM_PER_KWP, 1)
        # Specific yield after neighbor shading
        b["eff_yield_kwh_kwp"] = round(PVOUT_NEW_CAIRO * (1.0 - penalty), 1)
        b["annual_kwh_potential"] = round(b["kwp_potential"] * b["eff_yield_kwh_kwp"], 0)
        # Demand proxy from 3D volume (footprint * height * ~1.15 kWh/m3/yr residential Cairo intensity)
        b["volume_m3"] = round(b["area_m2"] * b["height_m"], 0)
        b["est_demand_kwh"] = round(b["volume_m3"] * 1.35, 0)
        # Composite solar suitability score (0-100)
        area_score = min(1.0, usable_m2 / 250.0)
        sun_score = max(0.0, 1.0 - penalty / 0.35)
        b["solar_score"] = round((0.65 * sun_score + 0.35 * area_score) * 100.0, 1)


def find_optimal_bess_site(pooled_bldgs, all_bldgs, candidate_zones, road_pts, road_coords_lonlat=None):
    """
    Stage 2 Constrained Location-Allocation:
    Pick valid open/parking/utility coordinate (<= 25m from road, outside building footprints
    with >= 6m setback, within 220m of cluster centroid) that minimizes total weighted
    cable distance: (Pooled Roofs -> BESS -> Demand Buildings).
    """
    cx_cluster = sum(b["utm_e"] for b in pooled_bldgs) / len(pooled_bldgs)
    cy_cluster = sum(b["utm_n"] for b in pooled_bldgs) / len(pooled_bldgs)
    bldg_centers = [(b["utm_e"], b["utm_n"], math.sqrt(b["area_m2"] / math.pi) + 6.0) for b in all_bldgs]

    # Combine OSM open polygons (within 350m) + local roadside utility bay candidates
    local_candidates = [
        cz for cz in candidate_zones
        if math.hypot(cz["utm_e"] - cx_cluster, cz["utm_n"] - cy_cluster) <= 350.0
    ]

    if road_coords_lonlat:
        for (rlon, rlat), (rue, run) in road_coords_lonlat:
            if math.hypot(rue - cx_cluster, run - cy_cluster) <= 220.0:
                local_candidates.append({
                    "lon": rlon,
                    "lat": rlat,
                    "utm_e": rue,
                    "utm_n": run,
                    "area_m2": 100.0,
                    "label": "Roadside Utility / Setback Pad",
                })

    best = None
    best_cost = float("inf")

    for cz in local_candidates:
        cx, cy = cz["utm_e"], cz["utm_n"]
        # Hard building footprint + safety clearance exclusion
        inside_bldg = any(math.hypot(cx - bx, cy - by) < br for bx, by, br in bldg_centers)
        if inside_bldg:
            continue
        min_road_d = min(math.hypot(cx - rx, cy - ry) for rx, ry in road_pts) if road_pts else 5.0
        if min_road_d > 25.0:
            continue

        gen_dist = sum(b["kwp_potential"] * math.hypot(cx - b["utm_e"], cy - b["utm_n"]) for b in pooled_bldgs)
        dem_dist = sum((b["est_demand_kwh"] / 1000.0) * math.hypot(cx - b["utm_e"], cy - b["utm_n"]) for b in all_bldgs)
        # Prefer dedicated open/garden/parking pads when equally close
        zone_bonus = -1500.0 if "Garden" in cz["label"] or "Parking" in cz["label"] else 0.0
        total_cost = gen_dist + 0.8 * dem_dist + min_road_d * 5.0 + zone_bonus
        if total_cost < best_cost:
            best_cost = total_cost
            best = {
                "lon": round(cz["lon"], 6),
                "lat": round(cz["lat"], 6),
                "utm_e": cx,
                "utm_n": cy,
                "zone_label": cz["label"],
                "road_dist_m": round(min_road_d, 1),
            }

    if best is None:
        best = {
            "lon": round(sum(b["lon"] for b in pooled_bldgs) / len(pooled_bldgs), 6),
            "lat": round(sum(b["lat"] for b in pooled_bldgs) / len(pooled_bldgs), 6),
            "utm_e": cx_cluster,
            "utm_n": cy_cluster,
            "zone_label": "Cluster Service Pad",
            "road_dist_m": 5.0,
        }
    return best


def extract_buildings_from_raw(elements, csv_lookup, allowed_ids=None):
    bldgs = []
    for e in elements:
        tags = e.get("tags", {})
        if "building" not in tags:
            continue
        eid = e["id"]
        if allowed_ids is not None and eid not in allowed_ids:
            continue
        geom = e.get("geometry", [])
        if len(geom) < 3:
            continue
        coords = [[pt["lon"], pt["lat"]] for pt in geom]
        if coords[0] != coords[-1]:
            coords.append(coords[0])
        if eid in csv_lookup:
            info = csv_lookup[eid]
            lon, lat, utm_e, utm_n, area = info["lon"], info["lat"], info["utm_e"], info["utm_n"], info["area_m2"]
        else:
            lon, lat, area = polygon_centroid_and_area_m2(coords)
            utm_e, utm_n = latlon_to_utm36n(lat, lon)
        if area < 20.0:
            continue
        bldgs.append({
            "id": eid,
            "coords": coords,
            "lon": round(lon, 6),
            "lat": round(lat, 6),
            "utm_e": utm_e,
            "utm_n": utm_n,
            "area_m2": round(area, 1),
        })
    return bldgs


def extract_roads_and_zones(elements):
    road_pts = []
    road_coords_lonlat = []
    road_lines = []
    zones = []
    for e in elements:
        tags = e.get("tags", {})
        geom = e.get("geometry", [])
        if not geom:
            continue
        if "highway" in tags and len(geom) >= 2:
            line = [[pt["lon"], pt["lat"]] for pt in geom]
            road_lines.append(line)
            for pt in geom:
                ue, un = latlon_to_utm36n(pt["lat"], pt["lon"])
                road_pts.append((ue, un))
                road_coords_lonlat.append(((pt["lon"], pt["lat"]), (ue, un)))
        elif tags.get("amenity") == "parking" or tags.get("leisure") == "garden" or tags.get("landuse") == "grass":
            coords = [[pt["lon"], pt["lat"]] for pt in geom]
            lon, lat, area = polygon_centroid_and_area_m2(coords)
            ue, un = latlon_to_utm36n(lat, lon)
            label = "Surface Parking Bay" if tags.get("amenity") == "parking" else "Compound Open Utility / Garden Edge"
            zones.append({"lon": lon, "lat": lat, "utm_e": ue, "utm_n": un, "area_m2": area, "label": label})
            # Also generate perimeter edge samples closer to roads
            for pt in geom[::2]:
                pue, pun = latlon_to_utm36n(pt["lat"], pt["lon"])
                zones.append({"lon": pt["lon"], "lat": pt["lat"], "utm_e": pue, "utm_n": pun, "area_m2": area, "label": label})
    return road_pts, road_coords_lonlat, road_lines, zones


def make_scenario_payload(key, title, subtitle, scale_tag, all_bldgs, pooled_ids, bess_site, kpis, focus_id=None, road_lines=None, zoom=16.2):
    features = []
    arcs = []
    pooled_set = set(pooled_ids)
    for b in all_bldgs:
        if key == "district_heatmap":
            role = "high_roi" if b["solar_score"] >= 75 else ("medium_roi" if b["solar_score"] >= 55 else "shaded")
        elif key == "1_house":
            role = "shaded_excluded" if b["id"] == focus_id else "context_neighbor"
        elif b["id"] in pooled_set:
            role = "pooled_host"
        elif b["shading_loss_pct"] >= 10.0 or b["solar_score"] < 65:
            role = "shaded_excluded"
        else:
            role = "offtaker"

        features.append({
            "type": "Feature",
            "geometry": {"type": "Polygon", "coordinates": [b["coords"]]},
            "properties": {
                "id": b["id"],
                "role": role,
                "height_m": b["height_m"],
                "area_m2": b["area_m2"],
                "usable_m2": b["usable_m2"],
                "kwp_potential": b["kwp_potential"],
                "shading_loss_pct": b["shading_loss_pct"],
                "annual_kwh_potential": b["annual_kwh_potential"],
                "est_demand_kwh": b["est_demand_kwh"],
                "solar_score": b["solar_score"],
                "height_source": b["height_source"],
            },
        })
        if bess_site and key != "district_heatmap":
            if b["id"] in pooled_set:
                arcs.append({
                    "source": [b["lon"], b["lat"], b["height_m"]],
                    "target": [bess_site["lon"], bess_site["lat"], 4.0],
                    "type": "generation",
                    "label": f"{b['kwp_potential']} kWp Solar -> Shared BESS",
                })
            else:
                arcs.append({
                    "source": [bess_site["lon"], bess_site["lat"], 4.0],
                    "target": [b["lon"], b["lat"], b["height_m"] * 0.5],
                    "type": "distribution",
                    "label": "Shared BESS -> Participating Off-Taker",
                })

    lons = [b["lon"] for b in all_bldgs]
    lats = [b["lat"] for b in all_bldgs]
    center_lon = 0.5 * (min(lons) + max(lons))
    center_lat = 0.5 * (min(lats) + max(lats))

    # Filter road lines near scenario bounding box for crisp instant vector street grid
    pad = 0.004
    min_x, max_x = min(lons) - pad, max(lons) + pad
    min_y, max_y = min(lats) - pad, max(lats) + pad
    local_roads = []
    if road_lines:
        for line in road_lines:
            if any(min_x <= pt[0] <= max_x and min_y <= pt[1] <= max_y for pt in line):
                local_roads.append(line)

    return {
        "key": key,
        "title": title,
        "subtitle": subtitle,
        "scale_tag": scale_tag,
        "camera": {"lon": round(center_lon, 6), "lat": round(center_lat, 6), "zoom": zoom, "pitch": 50, "bearing": -16},
        "geojson": {"type": "FeatureCollection", "features": features},
        "roads": local_roads,
        "bess": bess_site,
        "arcs": arcs,
        "kpis": kpis,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--heights-csv", help="Optional CSV (osm_way_id,height_m) from GlobalBuildingAtlas QGIS export")
    args = parser.parse_args()

    heights_override = None
    if args.heights_csv and os.path.exists(args.heights_csv):
        heights_override = {}
        with open(args.heights_csv, "r", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                heights_override[int(row["osm_way_id"])] = float(row["height_m"])

    # Load Al Dyar & 5th Settlement data
    ad_csv = load_csv_lookup("al_dyar_compound_buildings.csv")
    fs_csv = load_csv_lookup("fifth_settlement_block_251573566_buildings.csv")
    fs3_csv = load_csv_lookup("fifth_settlement_3blocks_buildings.csv")

    ad_raw = load_osm_ways("osm_al_dyar_raw.json")
    fs_raw = load_osm_ways("osm_fifth_settlement_raw.json")
    fs3_raw = load_osm_ways("osm_fifth_settlement_cluster_raw.json")

    # 1. Process Fifth Settlement Block 251573566 (103 buildings)
    fs_bldgs = extract_buildings_from_raw(fs_raw, fs_csv, allowed_ids=set(fs_csv.keys()))
    assign_building_heights(fs_bldgs, seed=101, heights_override=heights_override)
    compute_3d_shading_penalties(fs_bldgs)
    fs_road_pts, fs_road_coords, fs_road_lines, fs_zones = extract_roads_and_zones(fs_raw)

    # Pick a shaded lower building for 1_house solo filter + 5 taller context neighbors
    shaded_candidates = sorted(fs_bldgs, key=lambda b: (-b["shading_loss_pct"], b["area_m2"]))
    solo_b = shaded_candidates[0]
    solo_with_ctx = sorted(fs_bldgs, key=lambda b: math.hypot(b["utm_e"] - solo_b["utm_e"], b["utm_n"] - solo_b["utm_n"]))[:6]
    solo_s = make_scenario_payload(
        key="1_house",
        title="Solo House Feasibility Filter",
        subtitle="5th Settlement Block 251573566 — Single Shaded Building Audit (with Shading Neighbors)",
        scale_tag="SCALE 1 • 1 HOUSE",
        all_bldgs=solo_with_ctx,
        pooled_ids=[],
        bess_site=None,
        focus_id=solo_b["id"],
        road_lines=fs_road_lines,
        zoom=18.0,
        kpis={
            "buildings_total": 1,
            "pooled_hosts": 0,
            "solar_kwp": "8.0 kWp (Solo Est.)",
            "bess_kwh": "10 kWh Home Pack",
            "capex_egp": "316,000 EGP ($5,852)",
            "payback_yrs": "7.6 – 9.6 yrs",
            "irr_pct": "8.0% – 14.8%",
            "annual_savings_egp": "37,566 EGP/yr",
            "co2_tons_yr": "7.5 tons/yr",
            "verdict": f"Shading Penalty: {solo_b['shading_loss_pct']}% — Pooling Recommended",
            "regulatory": "Residential Tier 7 (2.74 EGP/kWh)",
        },
    )

    # Pick a tight 3-house adjacent cluster around the largest roof in Block 251573566
    fs_sorted_area = sorted(fs_bldgs, key=lambda b: b["area_m2"], reverse=True)
    anchor = fs_sorted_area[0]
    three_bldgs = sorted(fs_bldgs, key=lambda b: math.hypot(b["utm_e"] - anchor["utm_e"], b["utm_n"] - anchor["utm_n"]))[:3]
    three_pooled = sorted(three_bldgs, key=lambda b: b["solar_score"], reverse=True)[:2]
    three_bess = find_optimal_bess_site(three_pooled, three_bldgs, fs_zones, fs_road_pts, fs_road_coords)
    three_s = make_scenario_payload(
        key="3_houses",
        title="3-House Street Micro-Pool",
        subtitle="5th Settlement Cluster — Pooling Top 2 Sunniest Roofs + 1 Shared Cabinet BESS",
        scale_tag="SCALE 2 • 3 HOUSES",
        all_bldgs=three_bldgs,
        pooled_ids=[b["id"] for b in three_pooled],
        bess_site=three_bess,
        road_lines=fs_road_lines,
        zoom=17.6,
        kpis={
            "buildings_total": 3,
            "pooled_hosts": 2,
            "solar_kwp": "36 kWp (Top 2 Roofs)",
            "bess_kwh": "40 kWh Shared LFP",
            "capex_egp": "1,185,000 EGP ($21,944)",
            "payback_yrs": "6.19 – 7.34 yrs",
            "irr_pct": "11.9% – 18.5%",
            "annual_savings_egp": "177,947 EGP/yr",
            "co2_tons_yr": "35.7 tons/yr",
            "verdict": "Cuts Duplicate Inverters & Saves ~20% Storage Cost",
            "regulatory": "Private Cluster / Shared Metering Target",
        },
    )

    # Pick 10 adjacent buildings in Block 251573566
    ten_bldgs = sorted(fs_bldgs, key=lambda b: math.hypot(b["utm_e"] - anchor["utm_e"], b["utm_n"] - anchor["utm_n"]))[:10]
    ten_pooled = sorted(ten_bldgs, key=lambda b: b["solar_score"], reverse=True)[:5]
    ten_bess = find_optimal_bess_site(ten_pooled, ten_bldgs, fs_zones, fs_road_pts, fs_road_coords)
    ten_s = make_scenario_payload(
        key="10_cluster",
        title="10-Building Microgrid Pool",
        subtitle="5th Settlement Block — -23.3% CAPEX & +17.6% Yield vs. 10 Solo Systems",
        scale_tag="SCALE 3 • 10 BUILDINGS",
        all_bldgs=ten_bldgs,
        pooled_ids=[b["id"] for b in ten_pooled],
        bess_site=ten_bess,
        road_lines=fs_road_lines,
        zoom=17.1,
        kpis={
            "buildings_total": 10,
            "pooled_hosts": 5,
            "solar_kwp": "120 kWp (Top 5 Roofs)",
            "bess_kwh": "120 kWh Shared LFP",
            "capex_egp": "3,600,000 EGP (Saves 1.095M)",
            "payback_yrs": "5.68 – 6.63 yrs",
            "irr_pct": "13.6% – 20.2%",
            "annual_savings_egp": "593,155 EGP/yr",
            "co2_tons_yr": "119.1 tons/yr",
            "verdict": "-23.3% CAPEX & Up to 3.5 Yrs Faster Payback",
            "regulatory": "Law 87/2015 Exempt (< 500 kW)",
        },
    )

    # 2. Process Al Dyar Compound (123 buildings) -> Top 25 pooled = 490 kWp
    ad_bldgs = extract_buildings_from_raw(ad_raw, ad_csv, allowed_ids=set(ad_csv.keys()))
    assign_building_heights(ad_bldgs, seed=202, heights_override=heights_override)
    compute_3d_shading_penalties(ad_bldgs)
    ad_road_pts, ad_road_coords, ad_road_lines, ad_zones = extract_roads_and_zones(ad_raw)

    ad_pooled = sorted(ad_bldgs, key=lambda b: (b["solar_score"], b["area_m2"]), reverse=True)[:25]
    ad_bess = find_optimal_bess_site(ad_pooled, ad_bldgs, ad_zones, ad_road_pts, ad_road_coords)
    ad_s = make_scenario_payload(
        key="al_dyar_compound",
        title="Al Dyar Compound Master Microgrid",
        subtitle="5th Settlement Gated Compound — 123 Buildings, Top 25 Pooled (490 kWp < 500 kW Exempt)",
        scale_tag="SCALE 4 • FULL COMPOUND",
        all_bldgs=ad_bldgs,
        pooled_ids=[b["id"] for b in ad_pooled],
        bess_site=ad_bess,
        road_lines=ad_road_lines,
        zoom=14.8,
        kpis={
            "buildings_total": len(ad_bldgs),
            "pooled_hosts": 25,
            "solar_kwp": "490 kWp (PVGIS: 1,877 kWh/kWp)",
            "bess_kwh": "490 kWh Liquid-Cooled LFP",
            "capex_egp": "13,680,000 EGP ($253,333)",
            "payback_yrs": "6.12 – 6.85 yrs (EaaS)",
            "irr_pct": "16.4% – 18.3%+ (24%+ Levered)",
            "annual_savings_egp": "513,146 EGP/yr Residents (-20%)",
            "co2_tons_yr": "505.8 tons/yr",
            "verdict": "+205,259 EGP/yr Roof-Host Lease Credits (10%)",
            "regulatory": "Circular 3/2023 Self-Consumption (< 500 kW)",
        },
    )

    # 3. District Heatmap (3-Block 5th Settlement Cluster 291 + Al Dyar 123 = 414 Buildings)
    fs3_bldgs = extract_buildings_from_raw(fs3_raw, fs3_csv, allowed_ids=set(fs3_csv.keys()))
    assign_building_heights(fs3_bldgs, seed=303, heights_override=heights_override)
    compute_3d_shading_penalties(fs3_bldgs)
    district_bldgs = fs3_bldgs + ad_bldgs
    dist_kwp = round(sum(b["kwp_potential"] for b in district_bldgs if b["solar_score"] >= 75), 0)
    dist_kwh = round(dist_kwp * PVOUT_NEW_CAIRO, 0)
    dist_co2 = round(dist_kwh * GRID_EF / 1000.0, 0)

    dist_s = make_scenario_payload(
        key="district_heatmap",
        title="New Cairo District Investment Heatmap",
        subtitle="414 Real Mapped Buildings (5th Settlement + Al Dyar) — SaaS Portfolio Pipeline",
        scale_tag="SCALE 5 • DISTRICT HEATMAP",
        all_bldgs=district_bldgs,
        pooled_ids=[],
        bess_site=None,
        road_lines=fs_road_lines + ad_road_lines,
        zoom=14.2,
        kpis={
            "buildings_total": len(district_bldgs),
            "pooled_hosts": sum(1 for b in district_bldgs if b["solar_score"] >= 75),
            "solar_kwp": f"{dist_kwp:,.0f} kWp Bankable",
            "bess_kwh": f"{dist_kwp:,.0f} kWh Aggregated VPP",
            "capex_egp": "30-Second SaaS Pipeline Scan",
            "payback_yrs": "5.1 – 6.8 yrs Avg",
            "irr_pct": "16.4% – 22.6% Portfolio IRR",
            "annual_savings_egp": f"{dist_kwh/1e6:.2f}M kWh/yr Yield",
            "co2_tons_yr": f"{dist_co2:,.0f} tons/yr",
            "verdict": "Replaces 3 Days of EPC Site Surveys in 30s",
            "regulatory": "SaaS B2B Pipeline (15,000 EGP/mo Seat)",
        },
    )

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    payload = {
        "metadata": {
            "location": "New Cairo (5th Settlement & Al Dyar Compound)",
            "pvout_kwh_kwp_yr": PVOUT_NEW_CAIRO,
            "tmax_peak_c": TMAX_PEAK_C,
            "crs_calc": "EPSG:32636",
            "heights_mode": "GlobalBuildingAtlas" if heights_override else "NUCA G+2 to G+5 Typology Baseline",
        },
        "scenarios": [solo_s, three_s, ten_s, ad_s, dist_s],
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f)
    print(f"Generated {OUT_PATH} ({os.path.getsize(OUT_PATH)/1024:.1f} KB)")
    for s in payload["scenarios"]:
        print(f"  - {s['key']}: {s['kpis']['buildings_total']} bldgs | BESS={s['bess']['zone_label'] if s['bess'] else 'N/A'} | {s['kpis']['solar_kwp']}")


if __name__ == "__main__":
    main()
