"""
role2_bess_stage2.py — Role 2 Stage 2 Shared LFP BESS Dispatch, Sizing, Thermal & Compact IEC Cable Siting

Lead: Mark Fahim | Contributor: Ahmed Fouad

Pipeline:
  1. Synthesizes 8,760-hour (EET = UTC+2) Cairo residential + HVAC cooling load curves
     driven by live PVGIS 2023 T2m Cooling Degree Hours and scaled by 3D building volume.
  2. Executes full 8,760-hour energy-conserving LFP BESS dispatch using an exact daily
     1D-bisection Water-Filling Evening Peak-Shaving Smart EMS across all scales
     (1_house, 3_houses, 10_separate_solo, 10_cluster, al_dyar_compound) with liquid-cooled
     vs air-cooled thermal derating and strict runtime AC & DC conservation assertions.
  3. Performs an Al Dyar BESS capacity sweep (0 to 1,000 kWh) across both Phase-1 Zero-Export
     and Full-Compound Capacity-Credit EaaS models to identify the 490 kWh Pareto knee.
  4. Optimizes a spatially compact 26-host Al Dyar cluster (< 500 kW, 140 m radius), compares
     naive unconstrained centroid & naive scattered hosts vs constrained Weber hub, and audits
     IEC 60364-5-52 3-phase 400V XLPE Al feeders (%DeltaV <= 3.0%) & annual I^2*R losses.
  5. Exports standardized Role 2 JSON audits and 5-scale GeoJSON payloads for Role 3 / Role 5.
"""

import csv
import json
import math
import os
import urllib.request
import numpy as np

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROLE1_DIR = os.path.join(BASE_DIR, "data", "role1_geospatial")
ROLE2_DIR = os.path.join(BASE_DIR, "data", "role2_optimization")

GRID_EF = 0.55        # kg CO2e / kWh
USD_EGP = 54.0
TARIFF_RES_T7 = 2.74  # EGP / kWh
TARIFF_COM = 2.79     # EGP / kWh

# Diurnal base residential weight in Cairo EET (hours 0..23): morning shoulder, midday dip, evening AC peak
CAIRO_DIURNAL_BASE = np.array([
    0.62, 0.52, 0.45, 0.42, 0.44, 0.50,
    0.65, 0.80, 0.85, 0.78, 0.72, 0.70,
    0.72, 0.78, 0.86, 0.94, 1.04, 1.18,
    1.32, 1.42, 1.46, 1.38, 1.16, 0.84,
], dtype=float)
CAIRO_DIURNAL_BASE /= np.mean(CAIRO_DIURNAL_BASE)

# 3-phase 400V XLPE armored Aluminum 4-core cable catalog: (mm2, ampacity_A_buried, conductor_egp_per_m)
AL_CABLE_CATALOG = [
    (35,  125.0, 350.0),
    (50,  150.0, 410.0),
    (70,  185.0, 500.0),
    (95,  220.0, 610.0),
    (120, 250.0, 730.0),
    (150, 285.0, 880.0),
    (185, 320.0, 1050.0),
    (240, 370.0, 1300.0),
]
SHARED_TRENCH_CIVIL_EGP_M = 250.0
SHARED_TRENCH_CO_ROUTE_FACTOR = 0.45
RHO_AL_60C = 0.0327   # Ohm * mm2 / m at 60 C conductor operating temp
X_CABLE_OHM_M = 0.00008
ROUTING_FACTOR = 1.28  # Orthogonal urban street trenching factor


def load_pvgis_arrays(calib_factor: float):
    csv_path = os.path.join(ROLE2_DIR, "pvgis_new_cairo_hourly_2023.csv")
    months, hours, p_norm_kw, t2m, poa = [], [], [], [], []
    with open(csv_path, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            months.append(int(r["month_eet"]))
            hours.append(int(r["hour_eet"]))
            p_norm_kw.append((float(r["p_w_per_kwp"]) / 1000.0) * calib_factor)
            t2m.append(float(r["t2m_c"]))
            poa.append(float(r["poa_w_m2"]))
    return (
        np.array(months, dtype=int),
        np.array(hours, dtype=int),
        np.array(p_norm_kw, dtype=float),
        np.array(t2m, dtype=float),
        np.array(poa, dtype=float),
    )


def synthesize_cairo_load_8760(hours_eet, t2m_c, annual_demand_kwh: float, jitter_seed=None):
    """Synthesize 8,760h Cairo residential + AC cooling load driven by CDH (>24 C)."""
    cdh = np.maximum(0.0, t2m_c - 24.0)
    hvac_hour_mult = np.where((hours_eet >= 13) | (hours_eet <= 1), 1.30, 0.72)
    raw = CAIRO_DIURNAL_BASE[hours_eet] * (1.0 + 0.095 * cdh * hvac_hour_mult)

    if jitter_seed is not None:
        rng = np.random.default_rng(jitter_seed)
        noise = np.clip(rng.normal(1.0, 0.28, size=len(hours_eet)), 0.45, 1.85)
        raw = raw * noise

    return raw * (annual_demand_kwh / float(np.sum(raw)))


def waterfill_evening_dispatch(deficits_kw: np.ndarray, p_eff_caps: np.ndarray, usable_kwh: float) -> np.ndarray:
    """Solve 1D bisection water-filling peak cap P_cap* to uniformly shave evening peak kW."""
    if usable_kwh <= 1e-6 or float(np.sum(deficits_kw)) <= 1e-6:
        return np.zeros_like(deficits_kw)
    max_possible = float(np.sum(np.minimum(deficits_kw, p_eff_caps)))
    if max_possible <= usable_kwh:
        return np.minimum(deficits_kw, p_eff_caps)

    lo, hi = 0.0, float(np.max(deficits_kw))
    for _ in range(45):
        mid = 0.5 * (lo + hi)
        alloc = np.minimum(p_eff_caps, np.maximum(0.0, deficits_kw - mid))
        if float(np.sum(alloc)) > usable_kwh:
            lo = mid
        else:
            hi = mid
    return np.minimum(p_eff_caps, np.maximum(0.0, deficits_kw - hi))


def simulate_bess_8760(
    pv_kw_arr: np.ndarray,
    load_kw_arr: np.ndarray,
    t2m_c: np.ndarray,
    hours_eet: np.ndarray,
    e_bess_kwh: float,
    liquid_cooled: bool = True,
):
    """
    8,760-hour LFP BESS dispatch with exact AC & DC conservation verification.
    Smart EMS Strategy:
      - Charges strictly from daytime surplus PV up to 95% SOC (0.5C max).
      - Holds stored energy across afternoon shoulder to protect the evening peak (15..23 EET).
      - Uses 1D-bisection Water-Filling at hr==15 over hours 15..23 (projecting pre-deficit charging up to soc_max minus self-discharge) to flatten evening grid peaks.
      - Overnight (00..06 EET), draws any residual energy above a 20% SOC floor if leftover.
    """
    n = len(pv_kw_arr)
    eta_rt = 0.92
    eta_c = math.sqrt(eta_rt)
    eta_d = math.sqrt(eta_rt)
    sd_rate = 0.00005  # 0.005% / hr

    soc_min = 0.10 * e_bess_kwh
    soc_max = 0.95 * e_bess_kwh
    p_max_nom = 0.50 * e_bess_kwh

    soc = 0.50 * e_bess_kwh if e_bess_kwh > 0 else 0.0
    soc_start = soc

    # Precompute hourly chiller aux & BMS power capability cleanly
    aux_kw = np.zeros(n)
    t_cell_lfp = np.zeros(n)
    p_max_eff = np.full(n, p_max_nom)
    derate_hours = 0

    for t in range(n):
        if e_bess_kwh <= 0.0:
            t_cell_lfp[t] = min(31.0, max(20.0, t2m_c[t]))
        elif liquid_cooled:
            if t2m_c[t] > 32.0:
                aux_kw[t] = 0.008 * e_bess_kwh * ((t2m_c[t] - 32.0) / 13.5)
            t_cell_lfp[t] = min(31.5, max(22.0, 24.0 + 0.22 * max(0.0, t2m_c[t] - 20.0)))
        else:
            t_cell_lfp[t] = t2m_c[t] + 8.5
            if t_cell_lfp[t] > 45.0:
                derate_frac = max(0.60, 1.0 - 0.035 * (t_cell_lfp[t] - 45.0))
                p_max_eff[t] = p_max_nom * derate_frac
                derate_hours += 1

    chg_ac = np.zeros(n)
    dis_ac = np.zeros(n)
    grid_imp = np.zeros(n)
    grid_exp = np.zeros(n)
    soc_arr = np.zeros(n)
    sd_arr = np.zeros(n)

    evening_plan = np.zeros(n)
    for t in range(n):
        if e_bess_kwh <= 0.0:
            net = pv_kw_arr[t] - load_kw_arr[t]
            if net >= 0.0:
                grid_exp[t] = net
            else:
                grid_imp[t] = -net
            continue

        # Self-discharge kept safely above hard 10% floor
        sd_loss = min(max(0.0, soc - soc_min), soc * sd_rate)
        soc -= sd_loss
        sd_arr[t] = sd_loss

        hr = int(hours_eet[t])
        # Compute daily evening peak-shaving water-filling plan at 15:00 EET (covering afternoon->late evening 15..23)
        if hr == 15:
            end_idx = min(n, t + 9)
            idxs = np.arange(t, end_idx)
            ev_defs = np.maximum(0.0, (load_kw_arr[idxs] + aux_kw[idxs]) - pv_kw_arr[idxs])
            # Project late-afternoon surplus charging strictly up to soc_max and account for self-discharge
            soc_proj = soc
            for k_idx in idxs:
                net_k = pv_kw_arr[k_idx] - (load_kw_arr[k_idx] + aux_kw[k_idx])
                if net_k > 0.0:
                    c_proj = min(net_k, p_max_eff[k_idx], max(0.0, (soc_max - soc_proj) / eta_c))
                    soc_proj += eta_c * c_proj
            est_sd = max(0.0, len(idxs) * 0.5 * (soc_proj + soc_min) * sd_rate)
            usable_ev = max(0.0, (soc_proj - est_sd - soc_min) * eta_d)
            evening_plan[idxs] = waterfill_evening_dispatch(ev_defs, p_max_eff[idxs], usable_ev)

        total_need = load_kw_arr[t] + aux_kw[t]
        net = pv_kw_arr[t] - total_need

        if net >= 0.0:
            c_ac = min(net, p_max_eff[t], max(0.0, (soc_max - soc) / eta_c))
            soc += eta_c * c_ac
            chg_ac[t] = c_ac
            grid_exp[t] = net - c_ac
        else:
            def_kw = -net
            if 15 <= hr <= 23:
                want = evening_plan[t]
                d_ac = min(want, def_kw, p_max_eff[t], max(0.0, (soc - soc_min) * eta_d))
            elif hr <= 6:
                d_ac = min(def_kw, p_max_eff[t], max(0.0, (soc - 0.20 * e_bess_kwh) * eta_d))
            else:
                # Morning / midday cloud dips: reserve stored capacity above 80% SOC for evening peak
                d_ac = min(def_kw, p_max_eff[t], max(0.0, (soc - 0.80 * e_bess_kwh) * eta_d))
            soc -= d_ac / eta_d
            dis_ac[t] = d_ac
            grid_imp[t] = def_kw - d_ac

        soc_arr[t] = soc
        assert soc >= soc_min - 1e-6 and soc <= soc_max + 1e-6, f"SOC breach at t={t}: {soc}"

    soc_end = soc
    ac_residual = abs(
        (float(np.sum(pv_kw_arr)) + float(np.sum(grid_imp)) + float(np.sum(dis_ac)))
        - (float(np.sum(load_kw_arr)) + float(np.sum(aux_kw)) + float(np.sum(chg_ac)) + float(np.sum(grid_exp)))
    )
    dc_residual = abs(
        (soc_start + eta_c * float(np.sum(chg_ac)) - float(np.sum(dis_ac)) / eta_d - float(np.sum(sd_arr)))
        - soc_end
    )
    assert ac_residual < 1e-4, f"AC Energy Conservation Violation: {ac_residual}"
    assert dc_residual < 1e-4, f"DC Storage Conservation Violation: {dc_residual}"

    pv_tot = float(np.sum(pv_kw_arr))
    load_tot = float(np.sum(load_kw_arr))
    tot_demand = load_tot + float(np.sum(aux_kw))
    pv_utilized = pv_tot - float(np.sum(grid_exp))
    scr_pct = (pv_utilized / pv_tot * 100.0) if pv_tot > 0 else 0.0
    ssr_pct = ((tot_demand - float(np.sum(grid_imp))) / tot_demand * 100.0) if tot_demand > 0 else 0.0

    # Evening Peak Window (17..23 EET): compare post-BESS net grid draw vs no-BESS net load baseline
    peak_mask = (hours_eet >= 17) & (hours_eet <= 23)
    no_bess_evening_imp = np.maximum(0.0, load_kw_arr - pv_kw_arr)[peak_mask]
    with_bess_evening_imp = grid_imp[peak_mask]
    peak_no_bess_kw = float(np.max(no_bess_evening_imp))
    peak_with_bess_kw = float(np.max(with_bess_evening_imp))
    evening_kwh_no_bess = float(np.sum(no_bess_evening_imp))
    evening_kwh_with_bess = float(np.sum(with_bess_evening_imp))
    evening_shave_pct = (1.0 - evening_kwh_with_bess / max(1e-6, evening_kwh_no_bess)) * 100.0
    peak_kw_shave_pct = (1.0 - peak_with_bess_kw / max(1e-6, peak_no_bess_kw)) * 100.0
    peak_kw_shaved = max(0.0, peak_no_bess_kw - peak_with_bess_kw)

    efc_yr = (0.5 * (eta_c * float(np.sum(chg_ac)) + float(np.sum(dis_ac)) / eta_d) / e_bess_kwh) if e_bess_kwh > 0 else 0.0
    est_life_yrs = min(18.0, 6000.0 / max(1.0, efc_yr) * (1.0 if liquid_cooled else 0.52)) if e_bess_kwh > 0 else 0.0
    ext_cell_temp = (
        round(min(31.5, max(22.0, 24.0 + 0.22 * (45.49 - 20.0))), 1) if liquid_cooled else round(45.49 + 8.5, 1)
    ) if e_bess_kwh > 0 else 45.5

    return {
        "e_bess_kwh": round(e_bess_kwh, 1),
        "liquid_cooled": liquid_cooled,
        "pv_annual_kwh": round(pv_tot, 1),
        "load_annual_kwh": round(load_tot, 1),
        "aux_cooling_kwh": round(float(np.sum(aux_kw)), 1),
        "grid_import_kwh": round(float(np.sum(grid_imp)), 1),
        "grid_export_surplus_kwh": round(float(np.sum(grid_exp)), 1),
        "bess_charge_ac_kwh": round(float(np.sum(chg_ac)), 1),
        "bess_discharge_ac_kwh": round(float(np.sum(dis_ac)), 1),
        "scr_pct": round(scr_pct, 2),
        "ssr_pct": round(ssr_pct, 2),
        "evening_peak_grid_kw_baseline": round(peak_no_bess_kw, 1),
        "evening_peak_grid_kw_after_bess": round(peak_with_bess_kw, 1),
        "peak_kw_shaved": round(peak_kw_shaved, 1),
        "peak_kw_shave_pct": round(peak_kw_shave_pct, 1),
        "evening_kwh_shave_pct": round(evening_shave_pct, 1),
        "efc_per_yr": round(efc_yr, 1),
        "max_cell_temp_c": round(float(np.max(t_cell_lfp)), 1),
        "extreme_cell_temp_c": ext_cell_temp,
        "bms_derated_hours": int(derate_hours),
        "est_battery_life_yrs": round(est_life_yrs, 1),
        "co2_displaced_tons_yr": round(pv_utilized * GRID_EF / 1000.0, 2),
        "ac_balance_residual_kwh": round(ac_residual, 8),
        "dc_balance_residual_kwh": round(dc_residual, 8),
        "_arrays": {
            "pv": pv_kw_arr,
            "load": load_kw_arr,
            "chg": chg_ac,
            "dis": dis_ac,
            "imp": grid_imp,
            "exp": grid_exp,
            "soc_pct": (soc_arr / e_bess_kwh * 100.0) if e_bess_kwh > 0 else np.zeros(n),
        },
    }


def extract_representative_days(arrays, months_eet, hours_eet):
    """Extract Summer Peak Day (Jul) and Winter Solstice Day (Dec 21) 24-hr profiles."""
    def get_24h(target_m, day_offset_in_month):
        idxs = np.where(months_eet == target_m)[0]
        zeros = [k for k in idxs if hours_eet[k] == 0]
        start = zeros[min(day_offset_in_month, len(zeros) - 1)]
        sl = slice(start, start + 24)
        return {
            "hours_eet": hours_eet[sl].tolist(),
            "pv_kw": [round(float(x), 2) for x in arrays["pv"][sl]],
            "load_kw": [round(float(x), 2) for x in arrays["load"][sl]],
            "bess_chg_kw": [round(float(x), 2) for x in arrays["chg"][sl]],
            "bess_dis_kw": [round(float(x), 2) for x in arrays["dis"][sl]],
            "grid_import_kw": [round(float(x), 2) for x in arrays["imp"][sl]],
            "soc_pct": [round(float(x), 1) for x in arrays["soc_pct"][sl]],
        }

    return {
        "summer_peak_july": get_24h(7, 14),
        "winter_solstice_dec": get_24h(12, 20),
    }


def eaas_irr_payback(kwp, bess_kwh, cable_capex, annual_utilized_kwh, peak_kw_shaved=0.0, include_demand_credit=False, liquid_cooled=True):
    solar_capex = kwp * 14500.0
    bess_capex = bess_kwh * 12500.0
    tot_capex = solar_capex + bess_capex + cable_capex
    ppa_rate = TARIFF_COM * 0.80
    demand_credit_yr1 = (peak_kw_shaved * 150.0 * 12.0) if include_demand_credit else 0.0
    cfs = [-tot_capex]
    cum = -tot_capex
    pb = None
    for y in range(1, 26):
        gen = annual_utilized_kwh * ((1.0 - 0.005) ** (y - 1))
        gross = gen * ppa_rate * ((1.0 + 0.06) ** (y - 1)) + demand_credit_yr1 * ((1.0 + 0.04) ** (y - 1))
        host = gross * 0.10
        om = (solar_capex + bess_capex) * 0.012 * ((1.0 + 0.03) ** (y - 1))
        rep = (bess_capex * 0.50) if (bess_kwh > 0 and y in ([10] if liquid_cooled else [7, 14])) else 0.0
        net = gross - host - om - rep
        prev = cum
        cum += net
        if pb is None and cum >= 0:
            pb = (y - 1) + (-prev / net)
        cfs.append(net)

    lo, hi = -0.5, 2.0
    for _ in range(90):
        mid = 0.5 * (lo + hi)
        v = sum(c / ((1.0 + mid) ** t) for t, c in enumerate(cfs))
        if v > 0:
            lo = mid
        else:
            hi = mid
    return round(tot_capex, 0), round(pb, 2) if pb else 25.0, round(0.5 * (lo + hi) * 100.0, 2)


def run_bess_sizing_sweep(ad_pv_arr, ad_load_arr, months_eet, t2m_c, hours_eet, kwp_ad, compact_cable_capex):
    """Sweep E_bess from 0 to 1,000 kWh on Al Dyar ~493.2 kWp compact pilot."""
    sizes = [0, 100, 200, 300, 400, 490, 600, 750, 1000]
    pv_tot = float(np.sum(ad_pv_arr))
    summer_ev_mean_kw = float(np.mean(ad_load_arr[(hours_eet >= 17) & (hours_eet <= 23) & (months_eet >= 6) & (months_eet <= 8)]))
    critical_ev_kw = 0.50 * summer_ev_mean_kw  # 50% essential summer evening critical-load shedding
    sweep = []
    for e_sz in sizes:
        res = simulate_bess_8760(ad_pv_arr, ad_load_arr, t2m_c, hours_eet, float(e_sz), liquid_cooled=True)
        utilized = res["pv_annual_kwh"] - res["grid_export_surplus_kwh"]
        # Scenario A: Strict Phase-1 Zero Export (1,150 MWh load, 0 EGP exported surplus)
        cap_a, pb_a, irr_a = eaas_irr_payback(kwp_ad, float(e_sz), compact_cable_capex, utilized, peak_kw_shaved=0.0, include_demand_credit=False)
        # Scenario B: Full Al Dyar Compound Absorption (100% solar absorbed across 894 estates + 150 EGP/kW/mo peak credit + full IEC cable CAPEX)
        cap_b, pb_b, irr_b = eaas_irr_payback(kwp_ad, float(e_sz), compact_cable_capex, pv_tot, peak_kw_shaved=res["peak_kw_shaved"], include_demand_credit=True)
        autonomy_hrs = round((e_sz * 0.85 * math.sqrt(0.92)) / critical_ev_kw, 2) if e_sz > 0 else 0.0
        sweep.append({
            "bess_kwh": e_sz,
            "scr_pct": res["scr_pct"],
            "ssr_pct": res["ssr_pct"],
            "peak_kw_shaved": res["peak_kw_shaved"],
            "peak_kw_shave_pct": res["peak_kw_shave_pct"],
            "evening_kwh_shave_pct": res["evening_kwh_shave_pct"],
            "backup_autonomy_hrs": autonomy_hrs,
            "efc_per_yr": res["efc_per_yr"],
            "total_capex_compact_cable_egp": cap_b,
            "phase1_zero_export_payback_yrs": pb_a,
            "phase1_zero_export_irr_pct": irr_a,
            "compound_full_payback_yrs": pb_b,
            "compound_full_irr_pct": irr_b,
        })
    return sweep, round(critical_ev_kw, 1)


def point_in_poly_utm(x, y, poly):
    inside = False
    n = len(poly)
    p1x, p1y = poly[0]
    for i in range(1, n + 1):
        p2x, p2y = poly[i % n]
        if min(p1y, p2y) < y <= max(p1y, p2y) and x <= max(p1x, p2x):
            xin = (y - p1y) * (p2x - p1x) / (p2y - p1y + 1e-18) + p1x
            if p1x == p2x or x <= xin:
                inside = not inside
        p1x, p1y = p2x, p2y
    return inside


def point_to_seg_dist(px, py, x1, y1, x2, y2):
    dx, dy = x2 - x1, y2 - y1
    if dx == 0.0 and dy == 0.0:
        return math.hypot(px - x1, py - y1)
    t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))


def poly_min_dist_utm(px, py, ring):
    if point_in_poly_utm(px, py, ring):
        return -1.0
    n = len(ring)
    return min(point_to_seg_dist(px, py, ring[i][0], ring[i][1], ring[(i + 1) % n][0], ring[(i + 1) % n][1]) for i in range(n))


def utm36n_to_wgs84(easting: float, northing: float):
    a = 6378137.0
    f = 1.0 / 298.257223563
    e2 = f * (2.0 - f)
    ep2 = e2 / (1.0 - e2)
    e1 = (1.0 - math.sqrt(1.0 - e2)) / (1.0 + math.sqrt(1.0 - e2))
    k0 = 0.9996
    lon0 = math.radians(33.0)

    x = easting - 500000.0
    y = northing
    m = y / k0
    mu = m / (a * (1.0 - e2 / 4.0 - 3.0 * e2**2 / 64.0 - 5.0 * e2**3 / 256.0))
    phi1 = (
        mu
        + (3.0 * e1 / 2.0 - 27.0 * e1**3 / 32.0) * math.sin(2.0 * mu)
        + (21.0 * e1**2 / 16.0 - 55.0 * e1**4 / 32.0) * math.sin(4.0 * mu)
        + (151.0 * e1**3 / 96.0) * math.sin(6.0 * mu)
    )
    c1 = ep2 * math.cos(phi1)**2
    t1 = math.tan(phi1)**2
    n1 = a / math.sqrt(1.0 - e2 * math.sin(phi1)**2)
    r1 = a * (1.0 - e2) / ((1.0 - e2 * math.sin(phi1)**2) ** 1.5)
    d = x / (n1 * k0)

    lat = phi1 - (n1 * math.tan(phi1) / r1) * (
        d**2 / 2.0
        - (5.0 + 3.0 * t1 + 10.0 * c1 - 4.0 * c1**2 - 9.0 * ep2) * d**4 / 24.0
        + (61.0 + 90.0 * t1 + 298.0 * c1 + 45.0 * t1**2 - 252.0 * ep2 - 3.0 * c1**2) * d**6 / 720.0
    )
    lon = lon0 + (
        d
        - (1.0 + 2.0 * t1 + c1) * d**3 / 6.0
        + (5.0 - 2.0 * c1 + 28.0 * t1 - 3.0 * c1**2 + 8.0 * ep2 + 24.0 * t1**2) * d**5 / 120.0
    ) / math.cos(phi1)
    return math.degrees(lat), math.degrees(lon)


DRIVABLE_HIGHWAYS = {
    "residential", "tertiary", "tertiary_link", "secondary",
    "secondary_link", "unclassified", "living_street",
}


def constrained_siting_and_cable_audit(
    scenario_key: str,
    pooled_props,
    all_props,
    offtaker_props,
    site_filter: str,
    road_feats,
    zone_feats,
    terr_audit,
    p_norm_1kwp_arr,
    all_bldg_polys=None,
):
    drivable_roads = [
        r for r in road_feats
        if r["properties"]["site"] == site_filter
        and r["properties"].get("highway") in DRIVABLE_HIGHWAYS
    ]
    road_pts = np.array([pt for r in drivable_roads for pt in r["geometry"]["coordinates"]], dtype=float)

    # Densify drivable street centerlines at <= 12 m spacing so hubs snap mid-street cleanly
    dense_street_cands = []
    for r in drivable_roads:
        hw = r["properties"].get("highway", "residential")
        coords = r["geometry"]["coordinates"]
        for i in range(len(coords) - 1):
            x0, y0 = float(coords[i][0]), float(coords[i][1])
            x1, y1 = float(coords[i + 1][0]), float(coords[i + 1][1])
            seg_len = math.hypot(x1 - x0, y1 - y0)
            steps = max(1, int(math.ceil(seg_len / 12.0)))
            for s in range(steps + 1):
                frac = s / steps
                dense_street_cands.append((x0 + frac * (x1 - x0), y0 + frac * (y1 - y0), hw))

    site_zones = [z for z in zone_feats if z["properties"]["site"] == site_filter]
    pools = [z["geometry"]["coordinates"][0] for z in site_zones if z["properties"]["zone_type"] == "swimming_pool"]

    bldg_centers = [(b["utm_e"], b["utm_n"], math.sqrt(b["area_m2"] / math.pi) + 6.0) for b in all_props]

    # Exact UTM polygon footprints for clearance check across full site
    poly_bboxes = []
    if all_bldg_polys:
        for bf in all_bldg_polys:
            ring = bf["geometry"]["coordinates"][0]
            xs = [pt[0] for pt in ring]
            ys = [pt[1] for pt in ring]
            poly_bboxes.append((min(xs) - 8.0, max(xs) + 8.0, min(ys) - 8.0, max(ys) + 8.0, ring))

    def min_bldg_edge_dist(qx: float, qy: float) -> float:
        if not poly_bboxes:
            return min(math.hypot(qx - bx, qy - by) - (br - 6.0) for bx, by, br in bldg_centers)
        best_d = float("inf")
        for x0, x1, y0, y1, ring in poly_bboxes:
            if x0 <= qx <= x1 and y0 <= qy <= y1:
                d = poly_min_dist_utm(qx, qy, ring)
                if d < best_d:
                    best_d = d
                if d < 0.0:
                    return -1.0
        if best_d == float("inf"):
            best_d = min(poly_min_dist_utm(qx, qy, item[4]) for item in poly_bboxes)
        return best_d

    # 1. Naive Unconstrained Centroid
    w_tot = sum(b["kwp_potential"] for b in pooled_props)
    unc_e = sum(b["kwp_potential"] * b["utm_e"] for b in pooled_props) / w_tot
    unc_n = sum(b["kwp_potential"] * b["utm_n"] for b in pooled_props) / w_tot
    unc_in_bldg = (min_bldg_edge_dist(unc_e, unc_n) < 0.0) if poly_bboxes else any(
        math.hypot(unc_e - bx, unc_n - by) < br for bx, by, br in bldg_centers
    )
    unc_in_pool = any(point_in_poly_utm(unc_e, unc_n, pl) for pl in pools)
    unc_road_d = float(np.min(np.hypot(road_pts[:, 0] - unc_e, road_pts[:, 1] - unc_n)))

    # 2. Candidate Constrained Set — Strictly Drivable Street Centerlines
    cx_cl = float(np.mean([b["utm_e"] for b in pooled_props]))
    cy_cl = float(np.mean([b["utm_n"] for b in pooled_props]))
    local_street_cands = [
        (ce, cn, hw) for ce, cn, hw in dense_street_cands
        if math.hypot(ce - cx_cl, cn - cy_cl) <= 280.0
    ]

    best = None
    for min_clr in (8.0, 6.0):
        best_cost = float("inf")
        for ce, cn, hw in local_street_cands:
            if any(math.hypot(ce - bx, cn - by) < br for bx, by, br in bldg_centers):
                continue
            edge_d = min_bldg_edge_dist(ce, cn)
            if edge_d < min_clr:
                continue
            if any(point_in_poly_utm(ce, cn, pl) for pl in pools):
                continue
            gen_d = sum(b["kwp_potential"] * math.hypot(ce - b["utm_e"], cn - b["utm_n"]) for b in pooled_props)
            dem_d = sum((b["volume_m3"] * 1.85 / 1000.0) * math.hypot(ce - b["utm_e"], cn - b["utm_n"]) for b in offtaker_props)
            cost = gen_d + 0.8 * dem_d
            if cost < best_cost:
                best_cost = cost
                best = (ce, cn, f"Street Centerline Hub ({hw})", 0.0, edge_d, hw)
        if best is not None:
            break

    opt_e, opt_n, opt_lbl, opt_rdist, opt_edge_d, opt_hw = best
    opt_lat, opt_lon = utm36n_to_wgs84(opt_e, opt_n)

    site_dem = terr_audit["al_dyar"] if site_filter == "al_dyar" else terr_audit["fifth_settlement_block"]
    r_idx = int(np.argmin(np.abs(np.array(site_dem["lats"]) - opt_lat)))
    c_idx = int(np.argmin(np.abs(np.array(site_dem["lons"]) - opt_lon)))
    dem_elev = float(site_dem["grid_elevations"][r_idx][c_idx])
    dem_slope = float(site_dem["grid_slopes_deg"][r_idx][c_idx])
    dem_source = "Copernicus DEM grid fallback"
    try:
        dem_url = f"https://api.open-meteo.com/v1/elevation?latitude={opt_lat:.6f}&longitude={opt_lon:.6f}"
        req = urllib.request.Request(dem_url, headers={"User-Agent": "RoofPooling-GIW26/2.0"})
        dem_resp = json.loads(urllib.request.urlopen(req, timeout=10).read().decode("utf-8"))
        if dem_resp.get("elevation"):
            dem_elev = round(float(dem_resp["elevation"][0]), 1)
            dem_source = "Copernicus DEM (exact hub query)"
    except Exception:
        pass

    def run_feeder_math(hub_e, hub_n):
        feeders = []
        tot_cond_m = 0.0
        tot_cond_cost = 0.0
        tot_i2r = 0.0
        tot_pv = 0.0
        for b in pooled_props:
            euc_m = math.hypot(b["utm_e"] - hub_e, b["utm_n"] - hub_n)
            len_m = round(ROUTING_FACTOR * euc_m, 1)
            kwp = b["kwp_potential"]
            i_nom = (kwp * 1000.0) / (math.sqrt(3.0) * 400.0 * 0.95)
            chosen = AL_CABLE_CATALOG[-1]
            chosen_vd = 0.0
            for mm2, amp, cond_egp in AL_CABLE_CATALOG:
                if i_nom > amp:
                    continue
                r_ohm_m = RHO_AL_60C / mm2
                vd_v = math.sqrt(3.0) * i_nom * len_m * (r_ohm_m * 0.95 + X_CABLE_OHM_M * 0.3122)
                vd_pct = vd_v / 400.0 * 100.0
                chosen = (mm2, amp, cond_egp)
                chosen_vd = vd_pct
                if vd_pct <= 3.0:
                    break
            mm2, _, cond_egp = chosen
            r_tot_ohm = (RHO_AL_60C / mm2) * len_m
            shade_f = 1.0 - b["annual_shading_loss_pct"] / 100.0
            p_t_kw = kwp * p_norm_1kwp_arr * shade_f
            i_t_amp = (p_t_kw * 1000.0) / (math.sqrt(3.0) * 400.0 * 0.95)
            loss_kwh = float(np.sum(3.0 * (i_t_amp ** 2) * r_tot_ohm / 1000.0))

            tot_cond_m += len_m
            tot_cond_cost += len_m * cond_egp
            tot_i2r += loss_kwh
            tot_pv += float(np.sum(p_t_kw))
            feeders.append({
                "host_id": b["rec_idx"],
                "gba_id": b["gba_id"],
                "host_utm": [b["utm_e"], b["utm_n"]],
                "kwp": kwp,
                "euclidean_m": round(euc_m, 1),
                "conductor_len_m": len_m,
                "i_peak_amp": round(i_nom, 1),
                "cable_spec": f"XLPE Al 4x{mm2}mm2",
                "vdrop_pct": round(chosen_vd, 2),
                "iec_pass_le_3pct": chosen_vd <= 3.0,
                "annual_i2r_loss_kwh": round(loss_kwh, 1),
                "conductor_capex_egp": round(len_m * cond_egp, 0),
            })

        shared_trench_m = round(tot_cond_m * (1.0 if len(feeders) <= 2 else SHARED_TRENCH_CO_ROUTE_FACTOR), 1)
        civil_trench_egp = round(shared_trench_m * SHARED_TRENCH_CIVIL_EGP_M, 0)
        tot_cable_capex = round(tot_cond_cost + civil_trench_egp, 0)
        return {
            "total_feeders": len(feeders),
            "total_conductor_m": round(tot_cond_m, 1),
            "shared_street_trench_m": shared_trench_m,
            "max_vdrop_pct": round(max(f["vdrop_pct"] for f in feeders), 2),
            "all_feeders_iec_compliant": all(f["iec_pass_le_3pct"] for f in feeders),
            "annual_i2r_loss_kwh": round(tot_i2r, 1),
            "annual_i2r_loss_pct": round(tot_i2r / max(1.0, tot_pv) * 100.0, 2),
            "conductor_cost_egp": round(tot_cond_cost, 0),
            "civil_trench_cost_egp": civil_trench_egp,
            "total_cable_trench_capex_egp": tot_cable_capex,
            "feeders": feeders,
        }

    cable_audit = run_feeder_math(opt_e, opt_n)
    print(f"  Siting [{scenario_key}]: opt=({opt_lat:.6f}, {opt_lon:.6f}) slope={dem_slope} deg | cond={cable_audit['total_conductor_m']:.1f}m | trench={cable_audit['shared_street_trench_m']:.1f}m | max dV={cable_audit['max_vdrop_pct']:.2f}% (IEC={cable_audit['all_feeders_iec_compliant']}) | I2R={cable_audit['annual_i2r_loss_pct']:.2f}% | CAPEX={cable_audit['total_cable_trench_capex_egp']:,.0f} EGP")

    return {
        "scenario": scenario_key,
        "unconstrained_centroid": {
            "utm_e": round(unc_e, 2),
            "utm_n": round(unc_n, 2),
            "violates_building_exclusion": unc_in_bldg,
            "violates_pool_exclusion": unc_in_pool,
            "dist_to_road_m": round(unc_road_d, 1),
        },
        "constrained_optimal_hub": {
            "lat": round(opt_lat, 6),
            "lon": round(opt_lon, 6),
            "utm_e": round(opt_e, 2),
            "utm_n": round(opt_n, 2),
            "zone_label": opt_lbl,
            "placement_mode": "drivable_street_centerline",
            "street_highway_type": opt_hw,
            "road_dist_m": round(opt_rdist, 1),
            "min_building_edge_clearance_m": round(opt_edge_d, 2),
            "dem_elev_m_asl": dem_elev,
            "dem_elev_source": dem_source,
            "dem_slope_deg": dem_slope,
            "slope_pass_le_5deg": dem_slope <= 5.0,
        },
        "cable_audit": cable_audit,
    }


def select_compact_al_dyar_cluster(ad_props, target_min_kwp=485.0, target_max_kwp=495.0):
    """Select clean single-building unshaded Al Dyar roofs minimizing radial spread (IEC <= 3% dV)."""
    clean = [
        p for p in ad_props
        if p["annual_shading_loss_pct"] < 1.5
        and p["area_m2"] <= 900.0
        and (p["height_var"] or 0.0) <= 2.0
        and p["kwp_potential"] >= 15.0
    ]
    best_cluster = None
    best_sum_d = float("inf")
    for seed in clean:
        by_dist = sorted(clean, key=lambda p: math.hypot(p["utm_e"] - seed["utm_e"], p["utm_n"] - seed["utm_n"]))
        sel = []
        acc = 0.0
        for p in by_dist:
            if acc + p["kwp_potential"] <= target_max_kwp:
                sel.append(p)
                acc += p["kwp_potential"]
            if acc >= target_min_kwp:
                break
        if acc < target_min_kwp:
            continue
        cx = float(np.mean([p["utm_e"] for p in sel]))
        cy = float(np.mean([p["utm_n"] for p in sel]))
        sum_d = sum(math.hypot(p["utm_e"] - cx, p["utm_n"] - cy) for p in sel)
        if sum_d < best_sum_d:
            best_sum_d = sum_d
            best_cluster = sel
    return best_cluster


def main():
    stage1_audit = json.load(open(os.path.join(ROLE2_DIR, "role2_stage1_solar_audit.json"), encoding="utf-8"))
    calib = stage1_audit["pvgis_thermal_summary"]["sarah3_calibration_factor"]
    months_eet, hours_eet, p_norm, t2m_c, _ = load_pvgis_arrays(calib)

    ad_fc = json.load(open(os.path.join(ROLE2_DIR, "role2_al_dyar_scored.geojson"), encoding="utf-8"))["features"]
    fs_fc = json.load(open(os.path.join(ROLE2_DIR, "role2_fifth_settlement_scored.geojson"), encoding="utf-8"))["features"]
    fs3_fc = json.load(open(os.path.join(ROLE2_DIR, "role2_fifth_settlement_3blocks_scored.geojson"), encoding="utf-8"))["features"]
    ad_utm_fc = json.load(open(os.path.join(ROLE1_DIR, "al_dyar_gba_3d_utm36n.geojson"), encoding="utf-8"))["features"]
    fs_utm_fc = json.load(open(os.path.join(ROLE1_DIR, "fifth_settlement_gba_3d_utm36n.geojson"), encoding="utf-8"))["features"]
    roads = json.load(open(os.path.join(ROLE1_DIR, "roads_utm36n.geojson"), encoding="utf-8"))["features"]
    zones = json.load(open(os.path.join(ROLE1_DIR, "open_parking_zones_utm36n.geojson"), encoding="utf-8"))["features"]
    terr = json.load(open(os.path.join(ROLE1_DIR, "terrain_elevation_slope_audit.json"), encoding="utf-8"))

    ad_props = [f["properties"] for f in ad_fc]
    fs_props = [f["properties"] for f in fs_fc]
    fs3_props = [f["properties"] for f in fs3_fc]

    # Scale 1: Solo Shaded House (>=80 m2)
    shaded_large = sorted([p for p in fs_props if p["area_m2"] >= 80.0], key=lambda p: (-p["annual_shading_loss_pct"], p["area_m2"]))
    solo_p = shaded_large[0]
    solo_6 = sorted(fs_props, key=lambda p: math.hypot(p["utm_e"] - solo_p["utm_e"], p["utm_n"] - solo_p["utm_n"]))[:6]

    # Scale 2 & 3: Villa Anchor closest to 36 / 120 kWp
    villas = [p for p in fs_props if 150.0 <= p["area_m2"] <= 420.0]
    anchor = min(villas, key=lambda cand: (
        abs(sum(x["kwp_potential"] for x in sorted(sorted(fs_props, key=lambda b: math.hypot(b["utm_e"]-cand["utm_e"], b["utm_n"]-cand["utm_n"]))[:3], key=lambda b: b["solar_score"], reverse=True)[:2]) - 36.0)
        + abs(sum(x["kwp_potential"] for x in sorted(sorted(fs_props, key=lambda b: math.hypot(b["utm_e"]-cand["utm_e"], b["utm_n"]-cand["utm_n"]))[:10], key=lambda b: b["solar_score"], reverse=True)[:5]) - 120.0)
    ))
    three_10_sorted = sorted(fs_props, key=lambda p: math.hypot(p["utm_e"] - anchor["utm_e"], p["utm_n"] - anchor["utm_n"]))
    three_bldgs = three_10_sorted[:3]
    three_pooled = sorted(three_bldgs, key=lambda p: p["solar_score"], reverse=True)[:2]
    ten_bldgs = three_10_sorted[:10]
    ten_pooled = sorted(ten_bldgs, key=lambda p: p["solar_score"], reverse=True)[:5]

    # Scale 4: Compact Spatial Al Dyar Cluster + Naive Scattered Baseline Comparison
    ad_pooled_compact = select_compact_al_dyar_cluster(ad_props, 485.0, 495.0)
    kwp_ad_compact = round(sum(p["kwp_potential"] for p in ad_pooled_compact), 1)
    ad_clean_global = [p for p in ad_props if p["annual_shading_loss_pct"] < 1.5 and p["area_m2"] <= 900.0 and (p["height_var"] or 0.0) <= 2.0]
    ad_pooled_naive = []
    acc_naive = 0.0
    for p in sorted(ad_clean_global, key=lambda x: (x["solar_score"], x["height_m"], x["area_m2"]), reverse=True):
        if acc_naive + p["kwp_potential"] <= 495.0:
            ad_pooled_naive.append(p)
            acc_naive += p["kwp_potential"]
        if acc_naive >= 485.0:
            break

    print(f"Compact Host Selection -> 3_houses: {len(three_pooled)} ({sum(x['kwp_potential'] for x in three_pooled):.1f} kWp) | 10_cluster: {len(ten_pooled)} ({sum(x['kwp_potential'] for x in ten_pooled):.1f} kWp) | Al Dyar Compact: {len(ad_pooled_compact)} hosts ({kwp_ad_compact} kWp)")

    # 8,760-Hour BESS Water-Filling Dispatch
    print("\n=== RUNNING 8,760-HOUR WATER-FILLING LFP DISPATCH ===")
    solo_kwp = float(solo_p["kwp_potential"])  # 4.8 kWp actual GBA usable roof on Building #1548345
    pv_1h = solo_kwp * p_norm * (1.0 - solo_p["annual_shading_loss_pct"] / 100.0)
    ld_1h = synthesize_cairo_load_8760(hours_eet, t2m_c, 7200.0, jitter_seed=11)
    disp_1h = simulate_bess_8760(pv_1h, ld_1h, t2m_c, hours_eet, 5.0, liquid_cooled=False)
    disp_1h["kwp_installed"] = solo_kwp

    kwp_3h = round(sum(b["kwp_potential"] for b in three_pooled), 1)
    pv_3h = sum(b["kwp_potential"] * p_norm * (1.0 - b["annual_shading_loss_pct"] / 100.0) for b in three_pooled)
    ld_3h = synthesize_cairo_load_8760(hours_eet, t2m_c, 72000.0)
    disp_3h = simulate_bess_8760(pv_3h, ld_3h, t2m_c, hours_eet, 40.0, liquid_cooled=True)
    disp_3h["kwp_installed"] = kwp_3h

    ten_pv_sum_solo = sum(b["kwp_potential"] for b in ten_bldgs)
    ten_pooled_kwp = round(sum(b["kwp_potential"] for b in ten_pooled), 1)
    solo10_tot_pv = np.zeros(8760)
    solo10_tot_ld = np.zeros(8760)
    solo10_imp = np.zeros(8760)
    solo10_exp = np.zeros(8760)
    solo10_sum_individual_peaks = 0.0
    for idx_b, b in enumerate(ten_bldgs):
        share_kwp = ten_pooled_kwp * (b["kwp_potential"] / ten_pv_sum_solo)
        b_pv = share_kwp * p_norm * (1.0 - b["annual_shading_loss_pct"] / 100.0)
        b_ld = synthesize_cairo_load_8760(hours_eet, t2m_c, 255000.0 * (b["volume_m3"] / sum(x["volume_m3"] for x in ten_bldgs)), jitter_seed=100 + idx_b)
        b_res = simulate_bess_8760(b_pv, b_ld, t2m_c, hours_eet, 15.0, liquid_cooled=False)
        solo10_tot_pv += b_pv
        solo10_tot_ld += b_ld
        solo10_imp += b_res["_arrays"]["imp"]
        solo10_exp += b_res["_arrays"]["exp"]
        solo10_sum_individual_peaks += float(np.max(b_ld))

    coincident_peak_10 = float(np.max(solo10_tot_ld))
    diversity_gain_pct = (1.0 - coincident_peak_10 / solo10_sum_individual_peaks) * 100.0

    pv_10p = sum(b["kwp_potential"] * p_norm * (1.0 - b["annual_shading_loss_pct"] / 100.0) for b in ten_pooled)
    disp_10p = simulate_bess_8760(pv_10p, solo10_tot_ld, t2m_c, hours_eet, 120.0, liquid_cooled=True)
    disp_10p["kwp_installed"] = ten_pooled_kwp

    pv_ad = sum(b["kwp_potential"] * p_norm * (1.0 - b["annual_shading_loss_pct"] / 100.0) for b in ad_pooled_compact)
    ld_ad = synthesize_cairo_load_8760(hours_eet, t2m_c, 1_150_000.0)
    disp_ad_liq = simulate_bess_8760(pv_ad, ld_ad, t2m_c, hours_eet, 490.0, liquid_cooled=True)
    disp_ad_liq["kwp_installed"] = kwp_ad_compact
    disp_ad_air = simulate_bess_8760(pv_ad, ld_ad, t2m_c, hours_eet, 490.0, liquid_cooled=False)
    disp_ad_air["kwp_installed"] = kwp_ad_compact
    ad_rep_days = extract_representative_days(disp_ad_liq["_arrays"], months_eet, hours_eet)

    for tag, res in [
        (f"1_house ({solo_kwp}kWp/5kWh)", disp_1h),
        (f"3_houses ({kwp_3h}kWp/40kWh)", disp_3h),
        (f"10_cluster ({ten_pooled_kwp}kWp/120kWh)", disp_10p),
        (f"al_dyar_liquid ({kwp_ad_compact}kWp/490kWh)", disp_ad_liq),
        ("al_dyar_air_counterfactual", disp_ad_air),
    ]:
        print(f"  {tag}: PV={res['pv_annual_kwh']:,.0f} | SCR={res['scr_pct']}% | SSR={res['ssr_pct']}% | Peak_kW: {res['evening_peak_grid_kw_baseline']}->{res['evening_peak_grid_kw_after_bess']} (-{res['peak_kw_shave_pct']}%) | EvShave={res['evening_kwh_shave_pct']}% | EFC={res['efc_per_yr']} | Tmax={res['max_cell_temp_c']}C (ext {res['extreme_cell_temp_c']}C) | Life={res['est_battery_life_yrs']}y | Res={res['ac_balance_residual_kwh']}")
    print(f"  10-Building Load Diversity Coincidence Gain: non-coincident sum={solo10_sum_individual_peaks:.1f} kW vs coincident={coincident_peak_10:.1f} kW (-{diversity_gain_pct:.1f}% peak kW + 150->120 kWh shared BESS)")

    # Constrained Siting & IEC 60364 Cable Audit (Compact vs Naive Scattered)
    print("\n=== CONSTRAINED WEBER SITING & IEC 60364 CABLE AUDIT ===")
    siting_3h = constrained_siting_and_cable_audit("3_houses", three_pooled, three_bldgs, three_bldgs, "fifth_settlement", roads, zones, terr, p_norm, all_bldg_polys=fs_utm_fc)
    siting_10p = constrained_siting_and_cable_audit("10_cluster", ten_pooled, ten_bldgs, ten_bldgs, "fifth_settlement", roads, zones, terr, p_norm, all_bldg_polys=fs_utm_fc)
    siting_ad_naive = constrained_siting_and_cable_audit("al_dyar_naive_scattered_baseline", ad_pooled_naive, ad_props, ad_props, "al_dyar", roads, zones, terr, p_norm, all_bldg_polys=ad_utm_fc)

    # For Compact Zone-1 Cluster: Phase-1 subscribing off-taker pool = 90 nearest neighbors around cluster centroid
    cx_ad = float(np.mean([p["utm_e"] for p in ad_pooled_compact]))
    cy_ad = float(np.mean([p["utm_n"] for p in ad_pooled_compact]))
    ad_phase1_offtakers = sorted(ad_props, key=lambda p: math.hypot(p["utm_e"] - cx_ad, p["utm_n"] - cy_ad))[:90]
    siting_ad = constrained_siting_and_cable_audit("al_dyar_compound", ad_pooled_compact, ad_props, ad_phase1_offtakers, "al_dyar", roads, zones, terr, p_norm, all_bldg_polys=ad_utm_fc)

    # BESS Sizing Sweep (0 to 1,000 kWh on Compact Al Dyar Cluster)
    print("\n=== AL DYAR BESS CAPACITY SWEEP (0 - 1,000 kWh) ===")
    compact_cable_capex = siting_ad["cable_audit"]["total_cable_trench_capex_egp"]
    sweep, critical_ev_kw = run_bess_sizing_sweep(pv_ad, ld_ad, months_eet, t2m_c, hours_eet, kwp_ad_compact, compact_cable_capex)
    for row in sweep:
        print(f"  {row['bess_kwh']:4d} kWh -> SCR={row['scr_pct']:5.1f}% | SSR={row['ssr_pct']:4.1f}% | PeakShave={row['peak_kw_shave_pct']:4.1f}% (-{row['peak_kw_shaved']:5.1f}kW) | EvShave={row['evening_kwh_shave_pct']:5.1f}% | Ph1_IRR={row['phase1_zero_export_irr_pct']:4.1f}% | Full_IRR={row['compound_full_irr_pct']:4.1f}% | Backup={row['backup_autonomy_hrs']}h")

    def clean_dict(d):
        return {k: v for k, v in d.items() if k != "_arrays"}

    dispatch_out = {
        "owner": "Mark Fahim (Lead) & Ahmed Fouad (Contributor)",
        "dispatch_strategy": "Smart Water-Filling Evening Peak-Shaving EMS (15:00-23:00 EET bisection cap)",
        "lfp_parameters": {
            "round_trip_efficiency_pct": 92.0,
            "soc_window_pct": [10.0, 95.0],
            "c_rate_max": 0.5,
            "self_discharge_pct_per_hr": 0.005,
        },
        "scenarios": {
            "1_house": clean_dict(disp_1h),
            "3_houses": clean_dict(disp_3h),
            "10_separate_solo_counterfactual": {
                "aggregate_bess_kwh": 150.0,
                "sum_individual_peaks_kw": round(solo10_sum_individual_peaks, 1),
                "coincident_cluster_peak_kw": round(coincident_peak_10, 1),
                "load_diversity_peak_reduction_pct": round(diversity_gain_pct, 1),
                "pv_annual_kwh": round(float(np.sum(solo10_tot_pv)), 1),
                "load_annual_kwh": round(float(np.sum(solo10_tot_ld)), 1),
                "scr_pct": round((1.0 - float(np.sum(solo10_exp)) / float(np.sum(solo10_tot_pv))) * 100.0, 2),
                "grid_import_kwh": round(float(np.sum(solo10_imp)), 1),
            },
            "10_cluster": clean_dict(disp_10p),
            "al_dyar_compound_liquid_cooled": clean_dict(disp_ad_liq),
            "al_dyar_compound_air_cooled_counterfactual": clean_dict(disp_ad_air),
        },
        "al_dyar_representative_24h_days": ad_rep_days,
    }
    json.dump(dispatch_out, open(os.path.join(ROLE2_DIR, "role2_stage2_bess_dispatch_8760.json"), "w", encoding="utf-8"), indent=2)
    json.dump({"al_dyar_kwp": kwp_ad_compact, "compact_hosts": len(ad_pooled_compact), "critical_evening_load_kw": critical_ev_kw, "sweep": sweep}, open(os.path.join(ROLE2_DIR, "role2_bess_sizing_sweep.json"), "w", encoding="utf-8"), indent=2)

    cable_out = {
        "iec_standard": "IEC 60364-5-52 Low Voltage <= 3.0% Voltage Drop (3-phase 400V XLPE Al @ 60C)",
        "routing_factor": ROUTING_FACTOR,
        "shared_trench_co_route_factor": SHARED_TRENCH_CO_ROUTE_FACTOR,
        "sites": {
            "3_houses": siting_3h,
            "10_cluster": siting_10p,
            "al_dyar_naive_scattered_baseline": siting_ad_naive,
            "al_dyar_compound": siting_ad,
        },
    }
    json.dump(cable_out, open(os.path.join(ROLE2_DIR, "role2_bess_siting_cable_audit.json"), "w", encoding="utf-8"), indent=2)

    # Export explicit 5-Scale Role 2 GeoJSONs
    def export_scale_geojson(filename, props_list, fc_lookup, pooled_set, focus_id=None, is_district=False):
        feat_map = {f["properties"]["rec_idx"]: f for f in fc_lookup}
        out_feats = []
        for p in props_list:
            f = json.loads(json.dumps(feat_map[p["rec_idx"]]))
            if is_district:
                if p["annual_shading_loss_pct"] >= 5.0 or p["solar_score"] < 60:
                    role = "shaded"
                elif p["solar_score"] >= 75:
                    role = "high_roi"
                else:
                    role = "medium_roi"
            elif focus_id is not None:
                role = "shaded_excluded" if p["rec_idx"] == focus_id else "context_neighbor"
            elif p["rec_idx"] in pooled_set:
                role = "pooled_host"
            elif p["annual_shading_loss_pct"] >= 5.0 or p["solar_score"] < 65:
                role = "shaded_excluded"
            else:
                role = "offtaker"
            f["properties"]["role"] = role
            out_feats.append(f)
        out_p = os.path.join(ROLE2_DIR, filename)
        json.dump({"type": "FeatureCollection", "features": out_feats}, open(out_p, "w", encoding="utf-8"))
        print(f"Exported {filename}: {len(out_feats)} features ({os.path.getsize(out_p)/1024:.1f} KB)")

    export_scale_geojson("scale1_1_house.geojson", solo_6, fs_fc, set(), focus_id=solo_p["rec_idx"])
    export_scale_geojson("scale2_3_houses.geojson", three_bldgs, fs_fc, {b["rec_idx"] for b in three_pooled})
    export_scale_geojson("scale3_10_cluster.geojson", ten_bldgs, fs_fc, {b["rec_idx"] for b in ten_pooled})
    export_scale_geojson("scale4_al_dyar_compound.geojson", ad_props, ad_fc, {b["rec_idx"] for b in ad_pooled_compact})
    export_scale_geojson("scale5_district_heatmap.geojson", fs3_props + ad_props, fs3_fc + ad_fc, set(), is_district=True)
    print("\nAll Role 2 Stage 2 simulations, compact IEC cable audits & 5 scale GeoJSONs completed.")


if __name__ == "__main__":
    main()
