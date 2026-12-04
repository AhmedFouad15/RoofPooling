"""
role1_verify_layers.py — Multi-Source Cross-Validation, Sentinel-2 Currency,
Copernicus DEM Terrain Slope & OSM Constraints Audit (Role 1)
"""

import json
import math
import os
import urllib.parse
import urllib.request
import numpy as np
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as pafs

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PILOT_DIR = os.path.join(BASE_DIR, "data", "pilot_new_cairo")
OUT_DIR = os.path.join(BASE_DIR, "data", "role1_geospatial")

PILOT_LON_MIN, PILOT_LON_MAX = 31.428, 31.480
PILOT_LAT_MIN, PILOT_LAT_MAX = 30.002, 30.024

# Exact Snyder Transverse Mercator -> EPSG:32636
def wgs84_to_utm36n(lat_deg: float, lon_deg: float):
    a = 6378137.0
    f = 1.0 / 298.257223563
    e2 = f * (2.0 - f)
    ep2 = e2 / (1.0 - e2)
    k0 = 0.9996
    lon0 = math.radians(33.0)
    lat = math.radians(lat_deg)
    lon = math.radians(lon_deg)
    sin_lat = math.sin(lat)
    cos_lat = math.cos(lat)
    tan_lat = math.tan(lat)
    N = a / math.sqrt(1.0 - e2 * sin_lat * sin_lat)
    T = tan_lat * tan_lat
    C = ep2 * cos_lat * cos_lat
    A = cos_lat * (lon - lon0)
    M = a * (
        (1.0 - e2 / 4.0 - 3.0 * e2**2 / 64.0 - 5.0 * e2**3 / 256.0) * lat
        - (3.0 * e2 / 8.0 + 3.0 * e2**2 / 32.0 + 45.0 * e2**3 / 1024.0) * math.sin(2.0 * lat)
        + (15.0 * e2**2 / 256.0 + 45.0 * e2**3 / 1024.0) * math.sin(4.0 * lat)
        - (35.0 * e2**3 / 3072.0) * math.sin(6.0 * lat)
    )
    easting = 500000.0 + k0 * N * (
        A + (1.0 - T + C) * (A**3) / 6.0 + (5.0 - 18.0 * T + T**2 + 72.0 * C - 58.0 * ep2) * (A**5) / 120.0
    )
    northing = k0 * (
        M
        + N
        * tan_lat
        * (
            (A**2) / 2.0
            + (5.0 - T + 9.0 * C + 4.0 * C**2) * (A**4) / 24.0
            + (61.0 - 58.0 * T + T**2 + 600.0 * C - 330.0 * ep2) * (A**6) / 720.0
        )
    )
    return easting, northing


def point_in_poly(x: float, y: float, poly_pts):
    inside = False
    n = len(poly_pts)
    if n < 3:
        return False
    p1x, p1y = poly_pts[0]
    for i in range(1, n + 1):
        p2x, p2y = poly_pts[i % n]
        if min(p1y, p2y) < y <= max(p1y, p2y) and x <= max(p1x, p2x):
            xinters = (y - p1y) * (p2x - p1x) / (p2y - p1y + 1e-18) + p1x
            if p1x == p2x or x <= xinters:
                inside = not inside
        p1x, p1y = p2x, p2y
    return inside


def shoelace_area_m2(pts_m):
    if len(pts_m) < 3:
        return 0.0
    x = np.array([p[0] for p in pts_m], dtype=float)
    y = np.array([p[1] for p in pts_m], dtype=float)
    return 0.5 * abs(float(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))))


def load_boundary_polys():
    cb = json.load(open(os.path.join(PILOT_DIR, "compound_boundaries.json"), encoding="utf-8"))
    fs = json.load(open(os.path.join(PILOT_DIR, "osm_fifth_settlement_cluster_raw.json"), encoding="utf-8"))
    polys = {}
    for e in cb.get("elements", []) + fs.get("elements", []):
        eid = e.get("id")
        if eid in {251573210, 251573565, 251573566, 251573567}:
            polys[eid] = [(p["lon"], p["lat"]) for p in e["geometry"]]
    return polys


def audit_overture_vs_gba_vs_osm(polys):
    print("[1/4] Auditing Overture Maps 2026-11-18.0 vs GBA vs OSM...")
    s3 = pafs.S3FileSystem(anonymous=True, region="us-west-2")
    s3_path = "overturemaps-us-west-2/release/2026-11-18.0/theme=buildings/type=building/part-00191-50edc6b0-f671-512a-9a34-82ee8f0977c5-c000.zstd.parquet"
    dset = ds.dataset([s3_path], filesystem=s3, format="parquet")
    filt = (
        (pc.field("bbox", "xmin") <= PILOT_LON_MAX)
        & (pc.field("bbox", "xmax") >= PILOT_LON_MIN)
        & (pc.field("bbox", "ymin") <= PILOT_LAT_MAX)
        & (pc.field("bbox", "ymax") >= PILOT_LAT_MIN)
    )
    tbl = dset.to_table(columns=["id", "height", "num_floors", "sources", "bbox"], filter=filt)
    rows = tbl.to_pylist()

    ov_pilot_srcs = {}
    ov_ad = 0
    ov_fs1 = 0
    ov_heights = 0
    ov_floors = 0

    for r in rows:
        if r["height"] is not None:
            ov_heights += 1
        if r["num_floors"] is not None:
            ov_floors += 1
        src_list = r.get("sources") or []
        ds_name = src_list[0].get("dataset", "unknown") if src_list else "unknown"
        ov_pilot_srcs[ds_name] = ov_pilot_srcs.get(ds_name, 0) + 1
        bb = r["bbox"]
        clon = 0.5 * (bb["xmin"] + bb["xmax"])
        clat = 0.5 * (bb["ymin"] + bb["ymax"])
        if point_in_poly(clon, clat, polys[251573210]):
            ov_ad += 1
        if point_in_poly(clon, clat, polys[251573566]):
            ov_fs1 += 1

    # Load GBA summary & compute filtered habitable counts (height >= 2.5m & area >= 40 m2)
    gba_sum = json.load(open(os.path.join(OUT_DIR, "gba_extraction_summary.json"), encoding="utf-8"))
    gba_all = json.load(open(os.path.join(OUT_DIR, "new_cairo_pilot_gba_3d_wgs84.geojson"), encoding="utf-8"))["features"]
    gba_ad = json.load(open(os.path.join(OUT_DIR, "al_dyar_gba_3d_wgs84.geojson"), encoding="utf-8"))["features"]
    gba_fs1 = json.load(open(os.path.join(OUT_DIR, "fifth_settlement_gba_3d_wgs84.geojson"), encoding="utf-8"))["features"]
    gba_fs3 = json.load(open(os.path.join(OUT_DIR, "fifth_settlement_3blocks_gba_3d_wgs84.geojson"), encoding="utf-8"))["features"]

    def habitable_stats(feats):
        hab = [f["properties"] for f in feats if (f["properties"]["height_m"] or 0) >= 2.5 and f["properties"]["area_m2"] >= 40.0]
        hs = [p["height_m"] for p in hab]
        ars = [p["area_m2"] for p in hab]
        return {
            "raw_count": len(feats),
            "habitable_count_h25_a40": len(hab),
            "low_artifact_count": len(feats) - len(hab),
            "habitable_height_mean_m": round(float(np.mean(hs)), 2) if hs else None,
            "habitable_height_median_m": round(float(np.median(hs)), 2) if hs else None,
            "habitable_height_p90_m": round(float(np.percentile(hs, 90)), 2) if hs else None,
            "habitable_height_max_m": round(max(hs), 2) if hs else None,
            "habitable_footprint_m2": round(sum(ars), 1),
            "habitable_usable_60pct_m2": round(sum(ars) * 0.60, 1),
        }

    # Load OSM counts from pilot summary
    pilot_sum = json.load(open(os.path.join(PILOT_DIR, "pilot_summary_verified.json"), encoding="utf-8"))

    audit = {
        "pilot_bbox_wgs84": [PILOT_LON_MIN, PILOT_LAT_MIN, PILOT_LON_MAX, PILOT_LAT_MAX],
        "overture_release": "2026-11-18.0 (part-00191)",
        "overture_metrics": {
            "pilot_bbox_count": len(rows),
            "al_dyar_count": ov_ad,
            "fifth_settlement_block_251573566_count": ov_fs1,
            "with_real_height": ov_heights,
            "height_completeness_pct": round(100.0 * ov_heights / max(1, len(rows)), 2),
            "with_num_floors": ov_floors,
            "source_breakdown": ov_pilot_srcs,
        },
        "gba_metrics": {
            "source": gba_sum["source_dataset"],
            "pilot_bbox": habitable_stats(gba_all),
            "al_dyar_compound": habitable_stats(gba_ad),
            "fifth_settlement_block_251573566": habitable_stats(gba_fs1),
            "fifth_settlement_3blocks": habitable_stats(gba_fs3),
        },
        "osm_metrics": {
            "al_dyar_buildings": pilot_sum["osm_pilot_al_dyar_compound_251573210"]["building_count"],
            "al_dyar_footprint_m2": pilot_sum["osm_pilot_al_dyar_compound_251573210"]["total_roof_footprint_m2"],
            "fifth_settlement_block_buildings": pilot_sum["osm_pilot_fifth_settlement_block_251573566"]["building_count"],
            "fifth_settlement_block_footprint_m2": pilot_sum["osm_pilot_fifth_settlement_block_251573566"]["total_roof_footprint_m2"],
            "fifth_settlement_3blocks_buildings": pilot_sum["osm_pilot_fifth_settlement_3block_cluster"]["building_count"],
            "fifth_settlement_3blocks_footprint_m2": pilot_sum["osm_pilot_fifth_settlement_3block_cluster"]["total_roof_footprint_m2"],
            "with_real_height": 0,
            "height_completeness_pct": 0.0,
        },
    }
    with open(os.path.join(OUT_DIR, "overture_vs_gba_vs_osm_audit.json"), "w", encoding="utf-8") as f:
        json.dump(audit, f, indent=2)
    print("  Saved overture_vs_gba_vs_osm_audit.json")
    return audit


def audit_sentinel2_currency():
    print("[2/4] Querying Planetary Computer Sentinel-2 L2A STAC...")
    stac_url = "https://planetarycomputer.microsoft.com/api/stac/v1/search"
    q = {
        "collections": ["sentinel-2-l2a"],
        "bbox": [PILOT_LON_MIN, PILOT_LAT_MIN, PILOT_LON_MAX, PILOT_LAT_MAX],
        "limit": 5,
        "query": {"eo:cloud_cover": {"lt": 5}},
        "sortby": [{"field": "properties.datetime", "direction": "desc"}],
    }
    req = urllib.request.Request(stac_url, data=json.dumps(q).encode(), headers={"Content-Type": "application/json", "User-Agent": "Mozilla/5.0"})
    resp = json.loads(urllib.request.urlopen(req, timeout=25).read().decode("utf-8"))
    scenes = []
    for f in resp.get("features", []):
        p = f.get("properties", {})
        scenes.append({
            "scene_id": f["id"],
            "datetime_utc": p.get("datetime"),
            "platform": p.get("platform"),
            "mgrs_tile": p.get("s2:mgrs_tile"),
            "cloud_cover_pct": round(float(p.get("eo:cloud_cover", 0.0)), 4),
            "mean_solar_zenith_deg": round(float(p.get("s2:mean_solar_zenith", 0.0)), 2) if p.get("s2:mean_solar_zenith") else None,
            "mean_solar_azimuth_deg": round(float(p.get("s2:mean_solar_azimuth", 0.0)), 2) if p.get("s2:mean_solar_azimuth") else None,
            "nodata_pct": round(float(p.get("s2:nodata_pixel_percentage", 0.0)), 3) if p.get("s2:nodata_pixel_percentage") is not None else None,
        })
    out = {
        "stac_endpoint": stac_url,
        "collection": "sentinel-2-l2a",
        "query_bbox_wgs84": [PILOT_LON_MIN, PILOT_LAT_MIN, PILOT_LON_MAX, PILOT_LAT_MAX],
        "cloud_filter": "< 5%",
        "scenes_returned": len(scenes),
        "scenes": scenes,
    }
    with open(os.path.join(OUT_DIR, "sentinel2_currency_audit.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, indent=2)
    print(f"  Saved sentinel2_currency_audit.json ({len(scenes)} recent cloud-free scenes)")
    return out


def sample_dem_grid(name, lat_min, lat_max, lon_min, lon_max, rows=8, cols=8):
    lats = np.linspace(lat_min, lat_max, rows)
    lons = np.linspace(lon_min, lon_max, cols)
    pts_lat = []
    pts_lon = []
    for r in range(rows):
        for c in range(cols):
            pts_lat.append(round(float(lats[r]), 6))
            pts_lon.append(round(float(lons[c]), 6))

    url = (
        "https://api.open-meteo.com/v1/elevation?"
        + f"latitude={','.join(map(str, pts_lat))}&longitude={','.join(map(str, pts_lon))}"
    )
    resp = json.loads(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=25).read().decode("utf-8"))
    elev = np.array(resp["elevation"], dtype=float).reshape((rows, cols))

    # Metric grid spacing in EPSG:32636
    e0, n0 = wgs84_to_utm36n(float(lats[0]), float(lons[0]))
    e1, _ = wgs84_to_utm36n(float(lats[0]), float(lons[-1]))
    _, n1 = wgs84_to_utm36n(float(lats[-1]), float(lons[0]))
    dx = abs(e1 - e0) / (cols - 1)
    dy = abs(n1 - n0) / (rows - 1)

    dz_dy, dz_dx = np.gradient(elev, dy, dx)
    slope_deg = np.degrees(np.arctan(np.hypot(dz_dx, dz_dy)))

    return {
        "site": name,
        "grid_shape": f"{rows}x{cols} ({rows*cols} points)",
        "spacing_m": {"dx_m": round(dx, 1), "dy_m": round(dy, 1)},
        "elevation_m_asl": {
            "min": round(float(np.min(elev)), 1),
            "mean": round(float(np.mean(elev)), 1),
            "max": round(float(np.max(elev)), 1),
            "relief_m": round(float(np.max(elev) - np.min(elev)), 1),
        },
        "slope_deg": {
            "min": round(float(np.min(slope_deg)), 2),
            "mean": round(float(np.mean(slope_deg)), 2),
            "p90": round(float(np.percentile(slope_deg, 90)), 2),
            "max": round(float(np.max(slope_deg)), 2),
            "pct_le_5deg": round(float(np.mean(slope_deg <= 5.0) * 100.0), 1),
        },
        "grid_elevations": elev.round(1).tolist(),
        "grid_slopes_deg": slope_deg.round(2).tolist(),
        "lats": [round(float(x), 6) for x in lats],
        "lons": [round(float(x), 6) for x in lons],
    }


def audit_terrain_dem():
    print("[3/4] Sampling Copernicus DEM elevation & slope grids...")
    ad_dem = sample_dem_grid("Al Dyar Compound", 30.0078, 30.0214, 31.4618, 31.4745, rows=8, cols=8)
    fs_dem = sample_dem_grid("5th Settlement Block 251573566", 30.0060, 30.0106, 31.4342, 31.4389, rows=6, cols=6)

    # Also sample exact BESS coordinates from scenarios.json if available
    bess_checks = []
    sc_path = os.path.join(BASE_DIR, "app", "data", "scenarios.json")
    if os.path.exists(sc_path):
        sc_data = json.load(open(sc_path, encoding="utf-8"))
        bess_pts = [(s["key"], s["bess"]["lat"], s["bess"]["lon"]) for s in sc_data["scenarios"] if s.get("bess")]
        if bess_pts:
            u = f"https://api.open-meteo.com/v1/elevation?latitude={','.join(str(p[1]) for p in bess_pts)}&longitude={','.join(str(p[2]) for p in bess_pts)}"
            ev = json.loads(urllib.request.urlopen(u, timeout=15).read().decode())["elevation"]
            for (k, la, lo), e in zip(bess_pts, ev):
                bess_checks.append({"scenario": k, "lat": la, "lon": lo, "elev_m_asl": round(float(e), 1)})

    out = {
        "source": "Open-Meteo Elevation API (Copernicus DEM GLO-90/GLO-30)",
        "bess_slope_safety_threshold_deg": 5.0,
        "al_dyar": ad_dem,
        "fifth_settlement_block": fs_dem,
        "bess_candidate_elevations": bess_checks,
    }
    with open(os.path.join(OUT_DIR, "terrain_elevation_slope_audit.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, indent=2)
    print("  Saved terrain_elevation_slope_audit.json")
    return out


def export_osm_constraints_and_power_check():
    print("[4/4] Exporting standardized EPSG:32636 OSM roads/open zones & checking power grid...")
    road_feats = []
    zone_feats = []
    seen_roads = set()
    seen_zones = set()

    road_len_by_site = {"al_dyar": 0.0, "fifth_settlement": 0.0}
    zone_area_by_type = {}

    for site_key, fname in [("al_dyar", "osm_al_dyar_raw.json"), ("fifth_settlement", "osm_fifth_settlement_raw.json")]:
        els = json.load(open(os.path.join(PILOT_DIR, fname), encoding="utf-8")).get("elements", [])
        for e in els:
            tags = e.get("tags", {})
            geom = e.get("geometry", [])
            eid = e.get("id")
            if not geom:
                continue
            if "highway" in tags and len(geom) >= 2 and eid not in seen_roads:
                seen_roads.add(eid)
                pts_utm = [list(map(lambda v: round(v, 2), wgs84_to_utm36n(pt["lat"], pt["lon"]))) for pt in geom]
                seg_len = sum(math.hypot(pts_utm[i+1][0]-pts_utm[i][0], pts_utm[i+1][1]-pts_utm[i][1]) for i in range(len(pts_utm)-1))
                road_len_by_site[site_key] += seg_len
                road_feats.append({
                    "type": "Feature",
                    "geometry": {"type": "LineString", "coordinates": pts_utm},
                    "properties": {"osm_id": eid, "site": site_key, "highway": tags.get("highway"), "length_m": round(seg_len, 1)},
                })
            elif (tags.get("amenity") == "parking" or tags.get("leisure") in {"garden", "swimming_pool"} or tags.get("landuse") == "grass") and len(geom) >= 3 and eid not in seen_zones:
                seen_zones.add(eid)
                pts_utm = [list(map(lambda v: round(v, 2), wgs84_to_utm36n(pt["lat"], pt["lon"]))) for pt in geom]
                if pts_utm[0] != pts_utm[-1]:
                    pts_utm.append(pts_utm[0])
                area = shoelace_area_m2(pts_utm[:-1])
                ztype = tags.get("amenity") or tags.get("leisure") or tags.get("landuse")
                zone_area_by_type[ztype] = zone_area_by_type.get(ztype, 0.0) + area
                zone_feats.append({
                    "type": "Feature",
                    "geometry": {"type": "Polygon", "coordinates": [pts_utm]},
                    "properties": {"osm_id": eid, "site": site_key, "zone_type": ztype, "area_m2": round(area, 1)},
                })

    with open(os.path.join(OUT_DIR, "roads_utm36n.geojson"), "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "crs": {"type": "name", "properties": {"name": "urn:ogc:def:crs:EPSG::32636"}}, "features": road_feats}, f)
    with open(os.path.join(OUT_DIR, "open_parking_zones_utm36n.geojson"), "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "crs": {"type": "name", "properties": {"name": "urn:ogc:def:crs:EPSG::32636"}}, "features": zone_feats}, f)

    # Probe Overpass for power=transformer / power=substation in New Cairo
    q = f"""[out:json][timeout:25];
(
  node["power"~"transformer|substation"](29.990,31.420,30.030,31.490);
  way["power"~"transformer|substation"](29.990,31.420,30.030,31.490);
);
out center tags;"""
    power_status = {}
    power_feats = []
    endpoints_tried = []
    errors = []
    for ep in [
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
        "https://overpass.private.coffee/api/interpreter",
    ]:
        endpoints_tried.append(ep)
        try:
            req = urllib.request.Request(ep, data=urllib.parse.urlencode({"data": q}).encode(), headers={"User-Agent": "RoofPooling-GIW26/1.0"})
            resp = json.loads(urllib.request.urlopen(req, timeout=25).read().decode("utf-8"))
            els = resp.get("elements", [])
            power_status = {
                "endpoint": ep,
                "endpoints_tried": endpoints_tried,
                "status": "ok",
                "features_found": len(els),
            }
            for p in els:
                lat = p.get("lat") or p.get("center", {}).get("lat")
                lon = p.get("lon") or p.get("center", {}).get("lon")
                if lat and lon:
                    ue, un = wgs84_to_utm36n(lat, lon)
                    power_feats.append({
                        "type": "Feature",
                        "geometry": {"type": "Point", "coordinates": [round(ue, 2), round(un, 2)]},
                        "properties": {"osm_id": p["id"], "tags": p.get("tags", {}), "lat": lat, "lon": lon},
                    })
            break
        except Exception as e:
            errors.append(f"{ep}: {e}")
            power_status = {
                "endpoint": ep,
                "endpoints_tried": endpoints_tried,
                "errors": errors,
                "status": f"error: {e}",
                "features_found": 0,
            }

    if power_feats:
        with open(os.path.join(OUT_DIR, "power_grid_utm36n.geojson"), "w", encoding="utf-8") as f:
            json.dump({"type": "FeatureCollection", "crs": {"type": "name", "properties": {"name": "urn:ogc:def:crs:EPSG::32636"}}, "features": power_feats}, f)

    summary = {
        "roads_exported": len(road_feats),
        "road_length_m": {k: round(v, 1) for k, v in road_len_by_site.items()},
        "open_parking_zones_exported": len(zone_feats),
        "zone_area_by_type_m2": {k: round(v, 1) for k, v in zone_area_by_type.items()},
        "power_transformer_substation_check": power_status,
    }
    with open(os.path.join(OUT_DIR, "osm_constraints_summary.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)
    print("  Saved roads_utm36n.geojson, open_parking_zones_utm36n.geojson & osm_constraints_summary.json")
    return summary


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    polys = load_boundary_polys()
    audit_overture_vs_gba_vs_osm(polys)
    audit_sentinel2_currency()
    audit_terrain_dem()
    export_osm_constraints_and_power_check()
    print("\nAll Role 1 verification audits completed.")


if __name__ == "__main__":
    main()
