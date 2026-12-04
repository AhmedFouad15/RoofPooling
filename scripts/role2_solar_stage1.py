"""
role2_solar_stage1.py — Role 2 Stage 1 Solar Physics & Multi-Season 3D Shading Engine

Lead: Mark Fahim | Contributor: Ahmed Fouad

Pipeline:
  1. Fetches & caches live 8,760-hour PVGIS v5.3 (PVGIS-SARAH3 / ERA5) irradiance,
     PV power, ambient temperature, wind speed & solar elevation for New Cairo (2023),
     mapping UTC -> EET (UTC+2) and calibrating to 19-yr bankable 1,876.77 kWh/kWp/yr.
  2. Computes Spencer/NOAA solar geometry (declination, EoT, elevation, azimuth) across
     all 8,760 timestamps and validates computed solar elevation vs PVGIS H_sun.
  3. Evaluates the Faiman rooftop PV cell thermal model + 45.49 C extreme peak audit.
  4. Runs 12-month x 9-hour (108-ray) PVGIS-irradiance-weighted 3D neighbor shadow casting
     in EPSG:32636 via cKDTree across Al Dyar (894), 5th Settlement Block 251573566 (190),
     and 5th Settlement 3-Block Cluster (597), propagating GBA height_var into P90 bounds.
"""

import csv
import datetime
import json
import math
import os
import urllib.request
import numpy as np
from scipy.spatial import cKDTree

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROLE1_DIR = os.path.join(BASE_DIR, "data", "role1_geospatial")
PILOT_DIR = os.path.join(BASE_DIR, "data", "pilot_new_cairo")
OUT_DIR = os.path.join(BASE_DIR, "data", "role2_optimization")

PILOT_LAT = 30.0147
PILOT_LON = 31.4697
PVOUT_SARAH3_BANKABLE = 1876.77  # 19-yr PVGIS-SARAH3 bankable yield at 26 deg tilt
PVGIS_2023_URL = (
    f"https://re.jrc.ec.europa.eu/api/v5_3/seriescalc"
    f"?lat={PILOT_LAT}&lon={PILOT_LON}&startyear=2023&endyear=2023"
    f"&pvcalculation=1&peakpower=1&loss=14&angle=26&aspect=0&outputformat=json"
)

USABLE_ROOF_FACTOR = 0.60
SQM_PER_KWP = 10.0
MIN_HEIGHT_M = 2.5
MIN_AREA_M2 = 40.0


def fetch_or_load_pvgis_hourly():
    """Fetch 8,760 hourly PVGIS v5.3 records for 2023 or load cached CSV."""
    os.makedirs(OUT_DIR, exist_ok=True)
    csv_path = os.path.join(OUT_DIR, "pvgis_new_cairo_hourly_2023.csv")

    if not os.path.exists(csv_path) or sum(1 for _ in open(csv_path, encoding="utf-8")) < 8761:
        print(f"Fetching live 8,760h PVGIS v5.3 seriescalc for ({PILOT_LAT}, {PILOT_LON})...")
        req = urllib.request.Request(PVGIS_2023_URL, headers={"User-Agent": "RoofPooling-GIW26/2.0"})
        raw = json.loads(urllib.request.urlopen(req, timeout=40).read().decode("utf-8"))
        hourly = raw["outputs"]["hourly"]
        if len(hourly) != 8760:
            raise RuntimeError(f"Expected 8,760 PVGIS rows, got {len(hourly)}")

        with open(csv_path, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow([
                "time_utc", "time_eet", "month_eet", "hour_eet",
                "p_w_per_kwp", "poa_w_m2", "h_sun_deg", "t2m_c", "ws10m_ms",
            ])
            for row in hourly:
                dt_utc = datetime.datetime.strptime(row["time"], "%Y%m%d:%H%M")
                dt_eet = dt_utc + datetime.timedelta(hours=2)
                writer.writerow([
                    row["time"],
                    dt_eet.strftime("%Y-%m-%d %H:%M"),
                    dt_eet.month,
                    dt_eet.hour,
                    row["P"],
                    row["G(i)"],
                    row["H_sun"],
                    row["T2m"],
                    row["WS10m"],
                ])
        print(f"Saved {csv_path} (8,760 rows)")
    else:
        print(f"Using cached {csv_path}")

    rows = []
    with open(csv_path, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            rows.append({
                "time_utc": r["time_utc"],
                "time_eet": r["time_eet"],
                "month_eet": int(r["month_eet"]),
                "hour_eet": int(r["hour_eet"]),
                "p_w": float(r["p_w_per_kwp"]),
                "poa_w_m2": float(r["poa_w_m2"]),
                "h_sun_pvgis": float(r["h_sun_deg"]),
                "t2m_c": float(r["t2m_c"]),
                "ws10m_ms": float(r["ws10m_ms"]),
            })
    if len(rows) != 8760:
        raise RuntimeError(f"Expected 8,760 cached rows, got {len(rows)}")
    return rows


def spencer_solar_position(dt_utc: datetime.datetime, lat_deg: float = PILOT_LAT, lon_deg: float = PILOT_LON):
    """Spencer (1971) / NOAA astronomical solar elevation & azimuth (deg CW from North)."""
    doy = dt_utc.timetuple().tm_yday
    utc_h = dt_utc.hour + dt_utc.minute / 60.0 + dt_utc.second / 3600.0
    gamma = 2.0 * math.pi / 365.0 * (doy - 1 + (utc_h - 12.0) / 24.0)

    eot_min = 229.18 * (
        0.000075
        + 0.001868 * math.cos(gamma)
        - 0.032077 * math.sin(gamma)
        - 0.014615 * math.cos(2.0 * gamma)
        - 0.040849 * math.sin(2.0 * gamma)
    )
    decl_rad = (
        0.006918
        - 0.399912 * math.cos(gamma)
        + 0.070257 * math.sin(gamma)
        - 0.006758 * math.cos(2.0 * gamma)
        + 0.000907 * math.sin(2.0 * gamma)
        - 0.002697 * math.cos(3.0 * gamma)
        + 0.00148 * math.sin(3.0 * gamma)
    )

    tst_min = (utc_h * 60.0 + eot_min + 4.0 * lon_deg) % 1440.0
    ha_deg = tst_min / 4.0 - 180.0
    if ha_deg < -180.0:
        ha_deg += 360.0
    ha_rad = math.radians(ha_deg)
    lat_rad = math.radians(lat_deg)

    sin_el = max(-1.0, min(1.0, math.sin(lat_rad) * math.sin(decl_rad) + math.cos(lat_rad) * math.cos(decl_rad) * math.cos(ha_rad)))
    el_rad = math.asin(sin_el)
    el_deg = math.degrees(el_rad)

    cos_az = (math.sin(decl_rad) - math.sin(lat_rad) * sin_el) / max(1e-9, math.cos(lat_rad) * math.cos(el_rad))
    cos_az = max(-1.0, min(1.0, cos_az))
    az_deg = math.degrees(math.acos(cos_az))
    if ha_deg > 0.0:
        az_deg = 360.0 - az_deg
    return el_deg, az_deg, math.degrees(decl_rad), eot_min


def analyze_hourly_solar_and_thermal(rows):
    """Validate solar geometry vs PVGIS H_sun and evaluate Faiman thermal derating."""
    el_errs = []
    t_cell_all = []
    f_temp_weighted_num = 0.0
    f_temp_weighted_den = 0.0

    # Monthly aggregates (in EET)
    monthly_p_2023 = np.zeros(12)
    monthly_poa_sum = np.zeros(12)
    monthly_t2m_max = np.full(12, -99.0)
    monthly_tcell_max = np.full(12, -99.0)
    hourly_poa_by_mh = np.zeros((12, 24))
    hourly_poa_cnt = np.zeros((12, 24))

    for r in rows:
        dt_utc = datetime.datetime.strptime(r["time_utc"], "%Y%m%d:%H%M")
        el_comp, _, _, _ = spencer_solar_position(dt_utc)
        if r["h_sun_pvgis"] > 5.0:
            el_errs.append(el_comp - r["h_sun_pvgis"])

        poa = r["poa_w_m2"]
        t2m = r["t2m_c"]
        ws = max(0.3, r["ws10m_ms"])
        # Faiman roof-mounted c-Si module thermal model: U0 = 25.0, U1 = 6.84 W/(m2*K)
        t_cell = t2m + poa / (25.0 + 6.84 * ws)
        f_temp = 1.0 - 0.0035 * max(0.0, t_cell - 25.0)
        t_cell_all.append(t_cell)

        if poa > 10.0:
            f_temp_weighted_num += poa * f_temp
            f_temp_weighted_den += poa

        m_idx = r["month_eet"] - 1
        h_idx = r["hour_eet"]
        monthly_p_2023[m_idx] += r["p_w"] / 1000.0
        monthly_poa_sum[m_idx] += poa / 1000.0
        monthly_t2m_max[m_idx] = max(monthly_t2m_max[m_idx], t2m)
        monthly_tcell_max[m_idx] = max(monthly_tcell_max[m_idx], t_cell)
        hourly_poa_by_mh[m_idx, h_idx] += poa
        hourly_poa_cnt[m_idx, h_idx] += 1.0

    errs_arr = np.array(el_errs, dtype=float)
    raw_2023_yield = float(np.sum(monthly_p_2023))
    calibration_factor = PVOUT_SARAH3_BANKABLE / raw_2023_yield
    annual_temp_loss_pct = (1.0 - f_temp_weighted_num / f_temp_weighted_den) * 100.0

    # Extreme peak day thermal audit from NASA POWER June 2024 extreme (45.49 C ambient, 950 W/m2 POA, 2.0 m/s wind)
    t_cell_extreme = 45.49 + 950.0 / (25.0 + 6.84 * 2.0)
    derate_extreme_pct = 0.35 * max(0.0, t_cell_extreme - 25.0)

    # Optimal multi-year SARAH3 comparison (data/pilot_new_cairo/pvgis_26deg.json)
    pvgis_26 = json.load(open(os.path.join(PILOT_DIR, "pvgis_26deg.json"), encoding="utf-8"))
    sarah3_monthly = [round(m["E_m"], 2) for m in pvgis_26["outputs"]["monthly"]["fixed"]]

    # Monthly mean hourly POA matrix for 12x9 seasonal sun-ray weighting
    mean_hourly_poa = np.divide(hourly_poa_by_mh, np.maximum(1.0, hourly_poa_cnt))

    stats = {
        "pvgis_2023_raw_yield_kwh_kwp": round(raw_2023_yield, 2),
        "pvgis_sarah3_19yr_yield_kwh_kwp": PVOUT_SARAH3_BANKABLE,
        "sarah3_calibration_factor": round(calibration_factor, 5),
        "pvgis_2023_poa_kwh_m2": round(float(np.sum(monthly_poa_sum)), 2),
        "solar_elevation_validation": {
            "samples_hsun_gt_5deg": int(len(errs_arr)),
            "mae_deg": round(float(np.mean(np.abs(errs_arr))), 4),
            "rmse_deg": round(float(np.sqrt(np.mean(errs_arr ** 2))), 4),
            "max_abs_err_deg": round(float(np.max(np.abs(errs_arr))), 4),
        },
        "thermal_model_faiman": {
            "u0_w_m2k": 25.0,
            "u1_w_m3_sk": 6.84,
            "gamma_pmax_pct_per_c": -0.35,
            "max_2023_t2m_c": round(float(np.max(monthly_t2m_max)), 2),
            "max_2023_tcell_c": round(float(np.max(t_cell_all)), 2),
            "annual_poa_weighted_temp_loss_pct": round(annual_temp_loss_pct, 2),
            "nasa_power_extreme_t2m_c": 45.49,
            "extreme_peak_tcell_c": round(t_cell_extreme, 2),
            "extreme_peak_derating_pct": round(derate_extreme_pct, 2),
        },
        "monthly_yield_2023_kwh_kwp": [round(float(x), 2) for x in monthly_p_2023],
        "monthly_yield_sarah3_kwh_kwp": sarah3_monthly,
        "monthly_t2m_max_2023_c": [round(float(x), 2) for x in monthly_t2m_max],
        "monthly_tcell_max_2023_c": [round(float(x), 2) for x in monthly_tcell_max],
    }
    return stats, mean_hourly_poa


def build_108_sun_rays(mean_hourly_poa):
    """Build 12-month x 9-hour (08:00..16:00 solar time) irradiance-weighted sun vectors."""
    rays = []
    # Solar hours 08:00..16:00 on 21st of each month (representative astronomical dates)
    for m in range(1, 13):
        for hr in range(8, 17):
            dt_approx = datetime.datetime(2023, m, 21, hr - 2, 0, 0)  # approximate UTC for EET solar hour
            # Compute astronomical position at exact local solar hour omega = (hr - 12) * 15 deg
            doy = dt_approx.timetuple().tm_yday
            gamma = 2.0 * math.pi / 365.0 * (doy - 1)
            decl_rad = (
                0.006918 - 0.399912 * math.cos(gamma) + 0.070257 * math.sin(gamma)
                - 0.006758 * math.cos(2 * gamma) + 0.000907 * math.sin(2 * gamma)
                - 0.002697 * math.cos(3 * gamma) + 0.00148 * math.sin(3 * gamma)
            )
            ha_rad = math.radians((hr - 12.0) * 15.0)
            lat_rad = math.radians(PILOT_LAT)
            sin_el = max(0.05, min(1.0, math.sin(lat_rad) * math.sin(decl_rad) + math.cos(lat_rad) * math.cos(decl_rad) * math.cos(ha_rad)))
            el_rad = math.asin(sin_el)
            el_deg = math.degrees(el_rad)
            cos_az = max(-1.0, min(1.0, (math.sin(decl_rad) - math.sin(lat_rad) * sin_el) / max(1e-9, math.cos(lat_rad) * math.cos(el_rad))))
            az_deg = math.degrees(math.acos(cos_az))
            if hr > 12:
                az_deg = 360.0 - az_deg
            weight_poa = float(mean_hourly_poa[m - 1, hr])
            if weight_poa <= 1.0:
                weight_poa = 100.0 * math.sin(el_rad)
            rays.append({
                "month": m,
                "solar_hour": hr,
                "elev_deg": el_deg,
                "tan_el": math.tan(el_rad),
                "az_deg": az_deg,
                "shadow_dir_deg": (az_deg + 180.0) % 360.0,
                "weight_poa": weight_poa,
            })
    return rays


def score_habitable_buildings(geojson_filename: str, out_filename: str, rays):
    """Run vectorized 108-ray cKDTree 3D shading + uncertainty propagation + scoring."""
    in_path = os.path.join(ROLE1_DIR, geojson_filename)
    raw_feats = json.load(open(in_path, encoding="utf-8"))["features"]

    hab_feats = [
        f for f in raw_feats
        if (f["properties"].get("height_m") or 0.0) >= MIN_HEIGHT_M
        and f["properties"].get("area_m2", 0.0) >= MIN_AREA_M2
    ]
    n = len(hab_feats)
    coords = np.array([[f["properties"]["utm_e"], f["properties"]["utm_n"]] for f in hab_feats], dtype=float)
    heights = np.array([f["properties"]["height_m"] for f in hab_feats], dtype=float)
    areas = np.array([f["properties"]["area_m2"] for f in hab_feats], dtype=float)
    hvars = np.array([f["properties"].get("height_var") or 0.0 for f in hab_feats], dtype=float)
    radii = np.sqrt(areas / math.pi)

    tree = cKDTree(coords)
    neighbor_lists = tree.query_ball_tree(tree, r=85.0)

    # Pre-extract ray arrays
    tan_els = np.array([r["tan_el"] for r in rays], dtype=float)
    sh_dirs = np.array([r["shadow_dir_deg"] for r in rays], dtype=float)
    weights = np.array([r["weight_poa"] for r in rays], dtype=float)
    months = np.array([r["month"] for r in rays], dtype=int)

    w_dec = weights[months == 12]
    w_eq = weights[(months == 3) | (months == 9)]
    w_jun = weights[months == 6]
    tot_w = float(np.sum(weights))
    tot_dec = float(np.sum(w_dec))
    tot_eq = float(np.sum(w_eq))
    tot_jun = float(np.sum(w_jun))

    annual_losses = np.zeros(n)
    annual_losses_p90 = np.zeros(n)
    winter_losses = np.zeros(n)
    equinox_losses = np.zeros(n)
    summer_losses = np.zeros(n)

    for i in range(n):
        max_occ = np.zeros(len(rays))
        max_occ_p90 = np.zeros(len(rays))
        bx, by, bh, rb, vh = coords[i, 0], coords[i, 1], heights[i], radii[i], hvars[i]
        bh_p10 = max(1.0, bh - 0.5 * vh)

        for j in neighbor_lists[i]:
            if i == j:
                continue
            dh = heights[j] - bh
            dh_p90 = (heights[j] + 0.5 * hvars[j]) - bh_p10
            if dh_p90 <= 0.5:
                continue
            dx = bx - coords[j, 0]
            dy = by - coords[j, 1]
            dist = math.hypot(dx, dy)
            if dist < 1.0:
                continue

            rnb = radii[j]
            wall_gap = max(0.0, dist - rb - rnb)
            bearing = (math.degrees(math.atan2(dx, dy)) + 360.0) % 360.0
            half_cone = min(32.0, math.degrees(math.atan2(rnb + 0.5 * rb, max(1.0, dist))))
            ang_diffs = np.abs((bearing - sh_dirs + 180.0) % 360.0 - 180.0)
            hit_ang = ang_diffs <= half_cone
            if not np.any(hit_ang):
                continue

            if dh > 0.5:
                sh_len = dh / tan_els
                occ = np.clip((sh_len - wall_gap) / (2.0 * rb + 2.0), 0.0, 1.0)
                occ = np.where(hit_ang & (wall_gap < sh_len), occ, 0.0)
                max_occ = np.maximum(max_occ, occ)

            sh_len_p90 = dh_p90 / tan_els
            occ_p90 = np.clip((sh_len_p90 - wall_gap) / (2.0 * rb + 2.0), 0.0, 1.0)
            occ_p90 = np.where(hit_ang & (wall_gap < sh_len_p90), occ_p90, 0.0)
            max_occ_p90 = np.maximum(max_occ_p90, occ_p90)

        # Preserve 22% diffuse sky irradiance when direct beam is 100% occluded
        ray_loss = 0.78 * max_occ
        ray_loss_p90 = 0.78 * max_occ_p90

        annual_losses[i] = round(float(np.sum(ray_loss * weights) / tot_w * 100.0), 2)
        annual_losses_p90[i] = round(max(annual_losses[i], float(np.sum(ray_loss_p90 * weights) / tot_w * 100.0)), 2)
        winter_losses[i] = round(float(np.sum(ray_loss[months == 12] * w_dec) / tot_dec * 100.0), 2)
        equinox_losses[i] = round(float(np.sum(ray_loss[(months == 3) | (months == 9)] * w_eq) / tot_eq * 100.0), 2)
        summer_losses[i] = round(float(np.sum(ray_loss[months == 6] * w_jun) / tot_jun * 100.0), 2)

        p = hab_feats[i]["properties"]
        usable_m2 = round(areas[i] * USABLE_ROOF_FACTOR, 1)
        kwp = round(usable_m2 / SQM_PER_KWP, 1)
        eff_yield = round(PVOUT_SARAH3_BANKABLE * (1.0 - annual_losses[i] / 100.0), 1)
        annual_kwh = round(kwp * eff_yield, 0)
        vol_m3 = round(areas[i] * heights[i], 0)

        sun_score = max(0.0, 1.0 - (annual_losses[i] / 100.0) / 0.35)
        area_score = min(1.0, usable_m2 / 250.0)
        conf_score = max(0.0, 1.0 - hvars[i] / 4.0)
        solar_score = round((0.55 * sun_score + 0.30 * area_score + 0.15 * conf_score) * 100.0, 1)

        p.update({
            "usable_m2": usable_m2,
            "kwp_potential": kwp,
            "volume_m3": vol_m3,
            "annual_shading_loss_pct": annual_losses[i],
            "annual_shading_p90_pct": annual_losses_p90[i],
            "winter_shading_pct": winter_losses[i],
            "equinox_shading_pct": equinox_losses[i],
            "summer_shading_pct": summer_losses[i],
            "eff_yield_kwh_kwp": eff_yield,
            "annual_kwh_potential": annual_kwh,
            "solar_score": solar_score,
        })

    out_path = os.path.join(OUT_DIR, out_filename)
    json.dump({"type": "FeatureCollection", "features": hab_feats}, open(out_path, "w", encoding="utf-8"))
    print(f"Saved {out_filename}: {n} habitable scored roofs | shaded (>1%)={int(np.sum(annual_losses > 1.0))} | max_win={np.max(winter_losses):.1f}% vs max_sum={np.max(summer_losses):.1f}%")

    return {
        "habitable_count": n,
        "shaded_gt_1pct_count": int(np.sum(annual_losses > 1.0)),
        "shaded_gt_5pct_count": int(np.sum(annual_losses > 5.0)),
        "annual_loss_mean_pct": round(float(np.mean(annual_losses)), 2),
        "annual_loss_max_pct": round(float(np.max(annual_losses)), 2),
        "annual_loss_p90_max_pct": round(float(np.max(annual_losses_p90)), 2),
        "winter_loss_mean_pct": round(float(np.mean(winter_losses)), 2),
        "winter_loss_max_pct": round(float(np.max(winter_losses)), 2),
        "equinox_loss_mean_pct": round(float(np.mean(equinox_losses)), 2),
        "equinox_loss_max_pct": round(float(np.max(equinox_losses)), 2),
        "summer_loss_mean_pct": round(float(np.mean(summer_losses)), 2),
        "summer_loss_max_pct": round(float(np.max(summer_losses)), 2),
        "total_kwp_potential": round(float(np.sum([f["properties"]["kwp_potential"] for f in hab_feats])), 1),
        "total_annual_kwh": round(float(np.sum([f["properties"]["annual_kwh_potential"] for f in hab_feats])), 0),
        "total_volume_m3": round(float(np.sum(areas * heights)), 0),
    }


def main():
    rows = fetch_or_load_pvgis_hourly()
    solar_stats, mean_hourly_poa = analyze_hourly_solar_and_thermal(rows)
    rays = build_108_sun_rays(mean_hourly_poa)

    site_audits = {
        "al_dyar_compound": score_habitable_buildings("al_dyar_gba_3d_wgs84.geojson", "role2_al_dyar_scored.geojson", rays),
        "fifth_settlement_block_251573566": score_habitable_buildings("fifth_settlement_gba_3d_wgs84.geojson", "role2_fifth_settlement_scored.geojson", rays),
        "fifth_settlement_3blocks": score_habitable_buildings("fifth_settlement_3blocks_gba_3d_wgs84.geojson", "role2_fifth_settlement_3blocks_scored.geojson", rays),
    }

    audit = {
        "stage": "Role 2 Stage 1 — Live PVGIS 8760h Physics & Multi-Season 3D Shading",
        "owner": "Mark Fahim (Lead) & Ahmed Fouad (Contributor)",
        "sun_rays_evaluated_per_building": len(rays),
        "search_radius_m": 85.0,
        "diffuse_sky_fraction": 0.22,
        "pvgis_thermal_summary": solar_stats,
        "site_shading_audits": site_audits,
    }
    audit_path = os.path.join(OUT_DIR, "role2_stage1_solar_audit.json")
    json.dump(audit, open(audit_path, "w", encoding="utf-8"), indent=2)
    print("\n=== ROLE 2 STAGE 1 VERIFICATION SUMMARY ===")
    print("Solar Elev Validation:", solar_stats["solar_elevation_validation"])
    print("Thermal Audit:", solar_stats["thermal_model_faiman"])
    print("Shading Audits:", json.dumps(site_audits, indent=2))


if __name__ == "__main__":
    main()
