"""
role1_extract_gba_3d.py — Official GlobalBuildingAtlas 3D Extraction (Role 1)

Downloads/streams the organizer-provided Greater Cairo 3D GlobalBuildingAtlas
northern tile (`1.shp` + HTTP Range partial reads from 1.8 GB `1.dbf`), clips
strictly to the New Cairo Pilot Study Area (Al Dyar Compound + 5th Settlement
Block 251573566 & 3-Block Cluster), converts EPSG:3857 -> EPSG:4326 -> exact
EPSG:32636 (WGS 84 / UTM Zone 36N), performs spatial joins to OSM buildings, and
exports standardized GeoJSONs, override CSV, and empirical statistics.
"""

import csv
import json
import math
import os
import re
import struct
import urllib.request
import numpy as np

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PILOT_DATA_DIR = os.path.join(BASE_DIR, "data", "pilot_new_cairo")
OUT_DIR = os.path.join(BASE_DIR, "data", "role1_geospatial")
DEFAULT_LOCAL_CACHE = os.path.join(BASE_DIR, ".gba_cache")
PARENT_DIR = os.path.dirname(BASE_DIR)
LEGACY_SCRATCH_CACHE = r"C:\Users\Ahmed\.gemini\antigravity-cli\brain\7e809c14-74b6-4335-a01c-29e05abb6eb9\scratch\gba_cache"


def resolve_local_gba_file(filename: str) -> str:
    """Resolve 1.shp / 1.dbf from GBA_CACHE_DIR, repo root, parent dir, or .gba_cache."""
    candidates = [
        os.environ.get("GBA_CACHE_DIR"),
        DEFAULT_LOCAL_CACHE,
        BASE_DIR,
        PARENT_DIR,
        LEGACY_SCRATCH_CACHE,
    ]
    for folder in candidates:
        if folder:
            p = os.path.join(folder, filename)
            if os.path.exists(p):
                return p
    return os.path.join(os.environ.get("GBA_CACHE_DIR") or DEFAULT_LOCAL_CACHE, filename)

SHP_FILE_ID = "1vJFB3XCnZisfNh_7F-seMRzM5YEvJ6vf"  # 1.shp (363,951,428 bytes)
DBF_FILE_ID = "1Syo_zb8m4jy3O9q6cOJqAJfb57Rvzj0f"  # 1.dbf (1,981,622,735 bytes)

# Pilot Study Area BBox in WGS84
PILOT_LON_MIN, PILOT_LON_MAX = 31.428, 31.480
PILOT_LAT_MIN, PILOT_LAT_MAX = 30.002, 30.024

ORIGIN_SHIFT = 20037508.342789244


def latlon_to_webmerc(lat: float, lon: float):
    x = lon * ORIGIN_SHIFT / 180.0
    y = math.log(math.tan((90.0 + lat) * math.pi / 360.0)) * ORIGIN_SHIFT / math.pi
    return x, y


def webmerc_to_latlon(x: float, y: float):
    lon = x * 180.0 / ORIGIN_SHIFT
    lat = math.degrees(2.0 * math.atan(math.exp(y * math.pi / ORIGIN_SHIFT)) - math.pi / 2.0)
    return lat, lon


def wgs84_to_utm36n(lat_deg: float, lon_deg: float):
    """Exact Snyder Transverse Mercator projection to EPSG:32636 (WGS 84 / UTM Zone 36N)."""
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
        A
        + (1.0 - T + C) * (A**3) / 6.0
        + (5.0 - 18.0 * T + T**2 + 72.0 * C - 58.0 * ep2) * (A**5) / 120.0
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


def shoelace_area_and_perim(pts_m):
    if len(pts_m) < 3:
        return 0.0, 0.0
    x = np.array([p[0] for p in pts_m], dtype=float)
    y = np.array([p[1] for p in pts_m], dtype=float)
    area = 0.5 * abs(float(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))))
    dx = np.roll(x, -1) - x
    dy = np.roll(y, -1) - y
    perim = float(np.sum(np.hypot(dx, dy)))
    return area, perim


def point_in_poly(x: float, y: float, poly_pts):
    """Ray-casting point-in-polygon for [(lon, lat), ...]."""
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


def get_drive_confirmed_url(file_id: str) -> str:
    base_url = f"https://drive.usercontent.google.com/download?id={file_id}&export=download"
    r0 = urllib.request.urlopen(urllib.request.Request(base_url, headers={"User-Agent": "Mozilla/5.0"}), timeout=20)
    ct = r0.headers.get("Content-Type", "")
    if "text/html" not in ct:
        return base_url
    html = r0.read(40000).decode("utf-8", "ignore")
    m = re.findall(r'name="uuid" value="([^"]+)"', html)
    if not m:
        raise RuntimeError(f"Could not locate Google Drive confirm uuid for {file_id}")
    return f"https://drive.usercontent.google.com/download?id={file_id}&export=download&confirm=t&uuid={m[0]}"


def download_file_cached(file_id: str, dest_path: str, expected_bytes: int = 363951428):
    os.makedirs(os.path.dirname(dest_path), exist_ok=True)
    if os.path.exists(dest_path) and os.path.getsize(dest_path) == expected_bytes:
        print(f"Using cached {dest_path} ({os.path.getsize(dest_path):,} bytes)")
        return
    dl_url = get_drive_confirmed_url(file_id)
    print(f"Downloading 1.shp (~347 MB) to {dest_path}...")
    req = urllib.request.Request(dl_url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=180) as resp, open(dest_path, "wb") as out:
        total = 0
        while True:
            chunk = resp.read(1024 * 1024)
            if not chunk:
                break
            out.write(chunk)
            total += len(chunk)
    print(f"Downloaded {total:,} bytes.")


def stream_parse_shp(shp_path: str):
    """Stream-parse binary ESRI Shapefile and clip to Pilot Study BBox in EPSG:3857."""
    pxmin, pymin = latlon_to_webmerc(PILOT_LAT_MIN, PILOT_LON_MIN)
    pxmax, pymax = latlon_to_webmerc(PILOT_LAT_MAX, PILOT_LON_MAX)

    matched = []
    total_records = 0
    with open(shp_path, "rb") as f:
        hdr = f.read(100)
        file_len_words = struct.unpack(">i", hdr[24:28])[0]
        total_bytes = file_len_words * 2
        pos = 100
        while pos < total_bytes:
            rhdr = f.read(8)
            if len(rhdr) < 8:
                break
            rec_num, content_words = struct.unpack(">ii", rhdr)
            content_bytes = content_words * 2
            payload = f.read(content_bytes)
            pos += 8 + content_bytes
            total_records += 1
            if content_bytes < 44:
                continue
            stype = struct.unpack("<i", payload[0:4])[0]
            if stype != 5:  # Polygon
                continue
            xmin, ymin, xmax, ymax = struct.unpack("<4d", payload[4:36])
            if xmax < pxmin or xmin > pxmax or ymax < pymin or ymin > pymax:
                continue

            num_parts, num_pts = struct.unpack("<ii", payload[36:44])
            if num_parts < 1 or num_pts < 3:
                continue
            parts = struct.unpack(f"<{num_parts}i", payload[44:44 + 4 * num_parts])
            pts_off = 44 + 4 * num_parts
            ring0_end = parts[1] if num_parts > 1 else num_pts
            raw_pts = struct.unpack(f"<{ring0_end * 2}d", payload[pts_off:pts_off + ring0_end * 16])

            coords_wgs84 = []
            coords_utm36n = []
            for i in range(0, len(raw_pts), 2):
                lat, lon = webmerc_to_latlon(raw_pts[i], raw_pts[i + 1])
                ue, un = wgs84_to_utm36n(lat, lon)
                coords_wgs84.append([round(lon, 7), round(lat, 7)])
                coords_utm36n.append([round(ue, 2), round(un, 2)])

            if coords_wgs84[0] != coords_wgs84[-1]:
                coords_wgs84.append(coords_wgs84[0])
                coords_utm36n.append(coords_utm36n[0])

            # Exact shoelace on unique ring vertices
            area_m2, perim_m = shoelace_area_and_perim(coords_utm36n[:-1])
            if area_m2 < 10.0:
                continue

            clon = float(np.mean([p[0] for p in coords_wgs84[:-1]]))
            clat = float(np.mean([p[1] for p in coords_wgs84[:-1]]))
            cutm_e, cutm_n = wgs84_to_utm36n(clat, clon)

            matched.append({
                "rec_idx": rec_num - 1,
                "rec_num": rec_num,
                "coords_wgs84": coords_wgs84,
                "coords_utm36n": coords_utm36n,
                "lon": round(clon, 7),
                "lat": round(clat, 7),
                "utm_e": round(cutm_e, 2),
                "utm_n": round(cutm_n, 2),
                "area_m2": round(area_m2, 2),
                "perimeter_m": round(perim_m, 2),
            })

    print(f"Scanned {total_records:,} records in 1.shp -> {len(matched):,} buildings inside New Cairo pilot bbox.")
    return matched, total_records


def parse_dbf_record(rec: bytes) -> dict:
    """Decode one dBase IV record (source, id, region, height, var)."""
    src = rec[1:255].decode("utf-8", "ignore").strip()
    gid = rec[255:509].decode("utf-8", "ignore").strip()
    reg = rec[509:763].decode("utf-8", "ignore").strip()
    h_str = rec[763:787].decode("ascii", "ignore").strip()
    v_str = rec[787:811].decode("ascii", "ignore").strip()
    h_val = float(h_str) if h_str and h_str != "*" else None
    v_val = float(v_str) if v_str and v_str != "*" else None
    return {
        "gba_source": src,
        "gba_id": gid,
        "gba_region": reg,
        "height_m": round(h_val, 2) if h_val is not None else None,
        "height_var": round(v_val, 2) if v_val is not None else None,
    }


def fetch_dbf_attributes_range(dbf_file_id: str, rec_indices, local_dbf_path: str = None):
    """Read matched DBF records from local 1.dbf if present, else via coalesced HTTP 206 Range requests."""
    sorted_idx = sorted(set(rec_indices))
    if local_dbf_path and os.path.exists(local_dbf_path):
        print(f"Reading {len(sorted_idx):,} DBF records locally from {local_dbf_path}...")
        attrs = {}
        with open(local_dbf_path, "rb") as f:
            hdr_bytes = f.read(512)
            nrec, hlen, rlen = struct.unpack("<IHH", hdr_bytes[4:12])
            print(f"1.dbf header verified: nrec={nrec:,}, hlen={hlen}, rlen={rlen}")
            for idx in sorted_idx:
                f.seek(hlen + idx * rlen)
                attrs[idx] = parse_dbf_record(f.read(rlen))
        return attrs, nrec

    dl_url = get_drive_confirmed_url(dbf_file_id)
    # Read 512-byte header first to confirm hlen, rlen, nrec
    req_hdr = urllib.request.Request(dl_url, headers={"User-Agent": "Mozilla/5.0", "Range": "bytes=0-511"})
    hdr_bytes = urllib.request.urlopen(req_hdr, timeout=20).read(512)
    nrec, hlen, rlen = struct.unpack("<IHH", hdr_bytes[4:12])
    print(f"1.dbf header verified: nrec={nrec:,}, hlen={hlen}, rlen={rlen}")

    # Coalesce byte ranges if gap <= 128 KB and chunk <= 4 MB
    ranges = []
    cur_start = sorted_idx[0]
    cur_end = sorted_idx[0]
    for idx in sorted_idx[1:]:
        gap_bytes = (idx - cur_end) * rlen
        span_bytes = (idx - cur_start + 1) * rlen
        if gap_bytes <= 131072 and span_bytes <= 4 * 1024 * 1024:
            cur_end = idx
        else:
            ranges.append((cur_start, cur_end))
            cur_start = idx
            cur_end = idx
    ranges.append((cur_start, cur_end))
    print(f"Coalesced {len(sorted_idx):,} DBF lookups into {len(ranges)} HTTP 206 Range requests.")

    attrs = {}
    total_dl = 0
    for s_idx, e_idx in ranges:
        b_start = hlen + s_idx * rlen
        b_end = hlen + (e_idx + 1) * rlen - 1
        req = urllib.request.Request(dl_url, headers={"User-Agent": "Mozilla/5.0", "Range": f"bytes={b_start}-{b_end}"})
        buf = urllib.request.urlopen(req, timeout=45).read()
        total_dl += len(buf)
        for idx in sorted_idx:
            if s_idx <= idx <= e_idx:
                off = (idx - s_idx) * rlen
                attrs[idx] = parse_dbf_record(buf[off:off + rlen])
    print(f"Downloaded {total_dl / (1024*1024):.2f} MB via Range requests (out of 1,890 MB full 1.dbf).")
    return attrs, nrec


def load_boundary_polys():
    cb = json.load(open(os.path.join(PILOT_DATA_DIR, "compound_boundaries.json"), encoding="utf-8"))
    fs = json.load(open(os.path.join(PILOT_DATA_DIR, "osm_fifth_settlement_cluster_raw.json"), encoding="utf-8"))
    polys = {}
    for e in cb.get("elements", []) + fs.get("elements", []):
        eid = e.get("id")
        if eid in {251573210, 251573565, 251573566, 251573567}:
            polys[eid] = [(p["lon"], p["lat"]) for p in e["geometry"]]
    return polys


def make_geojson(records, crs_mode="wgs84"):
    feats = []
    for r in records:
        coords = r["coords_wgs84"] if crs_mode == "wgs84" else r["coords_utm36n"]
        feats.append({
            "type": "Feature",
            "geometry": {"type": "Polygon", "coordinates": [coords]},
            "properties": {
                "rec_idx": r["rec_idx"],
                "gba_id": r["gba_id"],
                "gba_source": r["gba_source"],
                "gba_region": r["gba_region"],
                "height_m": r["height_m"],
                "height_var": r["height_var"],
                "area_m2": r["area_m2"],
                "usable_m2": r["usable_m2"],
                "volume_m3": r["volume_m3"],
                "perimeter_m": r["perimeter_m"],
                "lon": r["lon"],
                "lat": r["lat"],
                "utm_e": r["utm_e"],
                "utm_n": r["utm_n"],
                "zone_tag": r["zone_tag"],
            },
        })
    fc = {"type": "FeatureCollection", "features": feats}
    if crs_mode == "utm36n":
        fc["crs"] = {"type": "name", "properties": {"name": "urn:ogc:def:crs:EPSG::32636"}}
    return fc


def summarize_subset(name, recs):
    hs = [r["height_m"] for r in recs if r["height_m"] is not None]
    vs = [r["height_var"] for r in recs if r["height_var"] is not None]
    areas = [r["area_m2"] for r in recs]
    vols = [r["volume_m3"] for r in recs if r["volume_m3"] is not None]
    srcs = {}
    for r in recs:
        s = r["gba_source"] or "unknown"
        srcs[s] = srcs.get(s, 0) + 1
    return {
        "name": name,
        "count": len(recs),
        "with_valid_height": len(hs),
        "height_min_m": round(min(hs), 2) if hs else None,
        "height_mean_m": round(float(np.mean(hs)), 2) if hs else None,
        "height_median_m": round(float(np.median(hs)), 2) if hs else None,
        "height_p90_m": round(float(np.percentile(hs, 90)), 2) if hs else None,
        "height_max_m": round(max(hs), 2) if hs else None,
        "var_mean": round(float(np.mean(vs)), 2) if vs else None,
        "var_median": round(float(np.median(vs)), 2) if vs else None,
        "total_footprint_m2": round(sum(areas), 1),
        "mean_footprint_m2": round(float(np.mean(areas)), 1) if areas else None,
        "total_usable_60pct_m2": round(sum(areas) * 0.60, 1),
        "total_volume_m3": round(sum(vols), 1),
        "source_breakdown": srcs,
    }


def spatial_join_osm_to_gba(gba_records):
    """Match OSM buildings in Al Dyar & 5th Settlement 3-block cluster to nearest/containing GBA 3D building."""
    osm_rows = []
    for fname in ["al_dyar_compound_buildings.csv", "fifth_settlement_3blocks_buildings.csv"]:
        with open(os.path.join(PILOT_DATA_DIR, fname), encoding="utf-8") as f:
            for row in csv.DictReader(f):
                osm_rows.append((fname, row))

    overrides = []
    stats = {}
    for fname, row in osm_rows:
        oid = int(row["osm_way_id"])
        olon = float(row["centroid_lon"])
        olat = float(row["centroid_lat"])
        oue = float(row["utm36n_easting_m"])
        oun = float(row["utm36n_northing_m"])

        # Check point-in-polygon first, then nearest within 18m
        match = None
        best_d = 999.0
        for g in gba_records:
            d = math.hypot(oue - g["utm_e"], oun - g["utm_n"])
            if d > 45.0:
                continue
            pip = point_in_poly(olon, olat, [(p[0], p[1]) for p in g["coords_wgs84"]])
            if pip and d < best_d:
                match = (g, d, True)
                best_d = d
                break
            if d < 18.0 and d < best_d:
                match = (g, d, False)
                best_d = d

        st = stats.setdefault(fname, {"total": 0, "matched": 0, "pip_exact": 0})
        st["total"] += 1
        if match and match[0]["height_m"] is not None:
            g, d, is_pip = match
            st["matched"] += 1
            if is_pip:
                st["pip_exact"] += 1
            overrides.append({
                "osm_way_id": oid,
                "dataset": fname,
                "height_m": g["height_m"],
                "height_var": g["height_var"],
                "gba_id": g["gba_id"],
                "gba_source": g["gba_source"],
                "dist_m": round(d, 2),
                "match_type": "point_in_polygon" if is_pip else "nearest_centroid_18m",
            })
    return overrides, stats


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    shp_cache = resolve_local_gba_file("1.shp")
    dbf_cache = resolve_local_gba_file("1.dbf")
    download_file_cached(SHP_FILE_ID, shp_cache, expected_bytes=363951428)

    matched, total_shp_records = stream_parse_shp(shp_cache)
    if not matched:
        raise RuntimeError("No buildings matched pilot bounding box!")

    attrs, total_dbf_records = fetch_dbf_attributes_range(DBF_FILE_ID, [m["rec_idx"] for m in matched], local_dbf_path=dbf_cache)
    polys = load_boundary_polys()

    al_dyar_recs = []
    fs_block_recs = []
    fs_3block_recs = []

    for m in matched:
        a = attrs.get(m["rec_idx"], {})
        m.update(a)
        h = m.get("height_m")
        m["usable_m2"] = round(m["area_m2"] * 0.60, 2)
        m["volume_m3"] = round(m["area_m2"] * h, 1) if h is not None else None

        in_ad = point_in_poly(m["lon"], m["lat"], polys[251573210])
        in_fs1 = point_in_poly(m["lon"], m["lat"], polys[251573566])
        in_fs3 = in_fs1 or point_in_poly(m["lon"], m["lat"], polys[251573565]) or point_in_poly(m["lon"], m["lat"], polys[251573567])

        if in_ad:
            m["zone_tag"] = "al_dyar_compound"
            al_dyar_recs.append(m)
        elif in_fs1:
            m["zone_tag"] = "fifth_settlement_block_251573566"
            fs_block_recs.append(m)
            fs_3block_recs.append(m)
        elif in_fs3:
            m["zone_tag"] = "fifth_settlement_3blocks"
            fs_3block_recs.append(m)
        else:
            m["zone_tag"] = "new_cairo_pilot_context"

    # Write standardized GeoJSON exports
    exports = [
        ("al_dyar_gba_3d_wgs84.geojson", al_dyar_recs, "wgs84"),
        ("al_dyar_gba_3d_utm36n.geojson", al_dyar_recs, "utm36n"),
        ("fifth_settlement_gba_3d_wgs84.geojson", fs_block_recs, "wgs84"),
        ("fifth_settlement_gba_3d_utm36n.geojson", fs_block_recs, "utm36n"),
        ("fifth_settlement_3blocks_gba_3d_wgs84.geojson", fs_3block_recs, "wgs84"),
        ("new_cairo_pilot_gba_3d_wgs84.geojson", matched, "wgs84"),
    ]
    for fname, recs, crs_mode in exports:
        out_p = os.path.join(OUT_DIR, fname)
        with open(out_p, "w", encoding="utf-8") as f:
            json.dump(make_geojson(recs, crs_mode), f)
        print(f"Saved {fname}: {len(recs)} features ({os.path.getsize(out_p)/1024:.1f} KB)")

    overrides, join_stats = spatial_join_osm_to_gba(matched)
    ovr_path = os.path.join(OUT_DIR, "gba_heights_override.csv")
    with open(ovr_path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["osm_way_id", "dataset", "height_m", "height_var", "gba_id", "gba_source", "dist_m", "match_type"])
        w.writeheader()
        w.writerows(overrides)
    print(f"Saved gba_heights_override.csv: {len(overrides)} matched OSM->GBA records | stats={join_stats}")

    summary = {
        "source_dataset": "Official GIW26 Greater Cairo 3D GlobalBuildingAtlas (1.shp / 1.dbf)",
        "total_records_in_1_shp": total_shp_records,
        "total_records_in_1_dbf": total_dbf_records,
        "pilot_bbox_wgs84": [PILOT_LON_MIN, PILOT_LAT_MIN, PILOT_LON_MAX, PILOT_LAT_MAX],
        "subsets": {
            "al_dyar_compound": summarize_subset("Al Dyar Compound (way 251573210)", al_dyar_recs),
            "fifth_settlement_block_251573566": summarize_subset("5th Settlement Block 251573566", fs_block_recs),
            "fifth_settlement_3blocks": summarize_subset("5th Settlement 3-Block Cluster", fs_3block_recs),
            "new_cairo_pilot_bbox": summarize_subset("Full New Cairo Pilot BBox", matched),
        },
        "osm_to_gba_join_stats": join_stats,
    }
    sum_path = os.path.join(OUT_DIR, "gba_extraction_summary.json")
    with open(sum_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)
    print("\n=== GBA SUMMARY ===")
    print(json.dumps(summary["subsets"], indent=2))


if __name__ == "__main__":
    main()
