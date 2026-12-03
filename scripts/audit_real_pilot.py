import csv
import math

# 1. Inspect real buildings from Al Dyar Compound & 5th Settlement Block
def load_csv(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))

import os
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data", "pilot_new_cairo")

al_dyar = load_csv(os.path.join(DATA_DIR, "al_dyar_compound_buildings.csv"))
fs_block = load_csv(os.path.join(DATA_DIR, "fifth_settlement_block_251573566_buildings.csv"))

al_areas = sorted([float(r["footprint_area_m2"]) for r in al_dyar], reverse=True)
fs_areas = sorted([float(r["footprint_area_m2"]) for r in fs_block], reverse=True)

print("Al Dyar total bldgs:", len(al_areas), "sum:", round(sum(al_areas), 1))
print("Al Dyar top 20 areas:", [round(x, 1) for x in al_areas[:20]])
print("Al Dyar top 25 sum:", round(sum(al_areas[:25]), 1), "m2 | top 30 sum:", round(sum(al_areas[:30]), 1), "m2")
print("FS Block total bldgs:", len(fs_areas), "sum:", round(sum(fs_areas), 1))
print("FS Block top 10 sum:", round(sum(fs_areas[:10]), 1), "m2 | top 3 sum:", round(sum(fs_areas[:3]), 1), "m2")

# 2. Exact Financial Model using Real PVGIS New Cairo Yield (1,876.77 kWh/kWp/yr)
PVOUT_NEW_CAIRO = 1876.77
GRID_EF = 0.55
USD_EGP = 54.0
DEGRADATION = 0.005

def npv(rate, cfs):
    return sum(c / ((1 + rate) ** t) for t, c in enumerate(cfs))

def irr(cfs):
    lo, hi = -0.5, 2.0
    for _ in range(100):
        mid = (lo + hi) / 2
        if npv(mid, cfs) > 0:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2

# Real Al Dyar Compound Pilot:
# Pool top 25 unshaded buildings out of 123 -> real roof sum
top25_footprint = sum(al_areas[:25])
usable_60 = top25_footprint * 0.60
# Standard tilted PV density ~10 m2/kWp -> cap at 490 kWp (< 500 kW Law 87/2015 threshold!)
kwp_compound = min(490.0, round(usable_60 / 10.0, 1))
bess_kwh = 490.0  # 1:1 kWh/kWp containerized liquid-cooled LFP BESS
# Cabling: ~750 m armored Al 4x35mm2 + trenching @ 600 EGP/m = 450,000 EGP
solar_capex = kwp_compound * 14500.0
bess_capex = bess_kwh * 12500.0  # conservative 12,500 EGP/kWh ($231/kWh) incl liquid cooling & NFPA855 pad
cable_capex = 450_000.0
total_capex = solar_capex + bess_capex + cable_capex

yr1_kwh = kwp_compound * PVOUT_NEW_CAIRO
yr1_co2 = yr1_kwh * GRID_EF / 1000.0
tariff_com = 2.79
ppa_rate = tariff_com * 0.80  # 2.232 EGP/kWh (20% discount)

def run_eaas(grant_pct=0.0, esc=0.06, host_share=0.10, om_pct=0.012, batt_rep_yr=10, batt_rep_pct=0.50):
    net_capex = total_capex * (1.0 - grant_pct)
    cfs = [-net_capex]
    cum = -net_capex
    pb = None
    for y in range(1, 26):
        gen = yr1_kwh * ((1 - DEGRADATION) ** (y - 1))
        gross = gen * ppa_rate * ((1 + esc) ** (y - 1))
        host = gross * host_share
        om = (solar_capex + bess_capex) * om_pct * ((1 + 0.03) ** (y - 1)) # modest local O&M inflation
        rep = (bess_capex * batt_rep_pct) if y == batt_rep_yr else 0.0
        net = gross - host - om - rep
        prev = cum
        cum += net
        if pb is None and cum >= 0:
            pb = (y - 1) + (-prev / net)
        cfs.append(net)
    return net_capex, pb, irr(cfs)*100, sum(cfs), cfs[1]

print("\n=== REAL AL DYAR COMPOUND PILOT (Top 25 of 123 buildings) ===")
print(f"Top 25 raw footprint: {top25_footprint:,.1f} m2 | 60% usable: {usable_60:,.1f} m2 -> Sized at {kwp_compound:.0f} kWp (<500 kW exempt!)")
print(f"CAPEX: Solar={solar_capex:,.0f} + BESS={bess_capex:,.0f} + Cable={cable_capex:,.0f} = {total_capex:,.0f} EGP (${total_capex/USD_EGP:,.0f})")
print(f"Yr1 Gen (PVGIS 1,876.77): {yr1_kwh:,.0f} kWh | Yr1 CO2 avoided: {yr1_co2:.1f} tons")
print(f"Yr1 Resident/HOA Savings (20% off 2.79): {yr1_kwh*(tariff_com-ppa_rate):,.0f} EGP | Yr1 Host Lease (10%): {yr1_kwh*ppa_rate*0.10:,.0f} EGP")

for label, g, e, rep_y in [
    ("Conservative (0% esc, Yr10 desert BESS refresh, no grant)", 0.0, 0.0, 10),
    ("Base Case (6% tariff esc, Yr10 desert BESS refresh, no grant)", 0.0, 0.06, 10),
    ("Bankable Case (6% esc, Yr10 refresh + 12.5% EBRD GEFF grant)", 0.125, 0.06, 10),
]:
    nc, pb, ir, np25, y1net = run_eaas(grant_pct=g, esc=e, batt_rep_yr=rep_y)
    print(f"  {label}:")
    print(f"    Net CAPEX: {nc:,.0f} EGP | Yr1 Net CF: {y1net:,.0f} EGP | Payback: {pb:.2f} yrs | IRR: {ir:.1f}% | 25-Yr Net: {np25:,.0f} EGP")

# Also compute 3-House Micro-Pool in Fifth Settlement Block (top 3 buildings in way 251573566, 108 kWp total on 1-2 sunniest or 36 kWp pooled)
top3_fs = sum(fs_areas[:3])
print(f"\n=== FIFTH SETTLEMENT 3-HOUSE MICRO-POOL (way 251573566 top 3 roofs) ===")
print(f"Top 3 footprints: {[round(x,1) for x in fs_areas[:3]]} -> Sum={top3_fs:.1f} m2, 60% usable={top3_fs*0.6:.1f} m2")
