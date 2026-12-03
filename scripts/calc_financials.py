# Exact financial modeling for Roof Pooling Business & Financial Report
# Grounded in EgyptERA tariffs, Global Solar Atlas (Cairo), BNEF BESS, and Egypt EPC benchmarks

USD_EGP = 54.0
PVOUT_CAIRO = 1804.0  # kWh / kWp / year (Global Solar Atlas)
GRID_EF = 0.55        # kg CO2e / kWh
TARIFF_RES_T7 = 2.74  # EGP / kWh (>1,000 kWh flat residential)
TARIFF_COM = 2.79     # EGP / kWh (>1,000 kWh commercial)
DEGRADATION = 0.005   # 0.5% / yr

def npv(rate, cashflows):
    return sum(cf / ((1 + rate) ** t) for t, cf in enumerate(cashflows))

def irr(cashflows, low=-0.5, high=2.0):
    for _ in range(100):
        mid = (low + high) / 2
        val = npv(mid, cashflows)
        if val > 0:
            low = mid
        else:
            high = mid
    return (low + high) / 2

def model_system(name, kwp, solar_capex_per_kwp, yield_factor, bess_kwh, bess_capex_per_kwh,
                 cabling_egp, tariff, om_pct=0.012, tariff_esc=0.06, years=25, batt_replace_yr=13, batt_replace_pct=0.55):
    solar_capex = kwp * solar_capex_per_kwp
    bess_capex = bess_kwh * bess_capex_per_kwh
    total_capex = solar_capex + bess_capex + cabling_egp
    yr1_kwh = kwp * PVOUT_CAIRO * yield_factor
    yr1_co2_tons = (yr1_kwh * GRID_EF) / 1000.0
    
    # Cashflows: Flat tariff vs Escalating tariff
    cfs_flat = [-total_capex]
    cfs_esc = [-total_capex]
    cum_flat = -total_capex
    cum_esc = -total_capex
    payback_flat = None
    payback_esc = None
    
    for y in range(1, years + 1):
        gen = yr1_kwh * ((1 - DEGRADATION) ** (y - 1))
        om = (solar_capex + bess_capex) * om_pct
        rep = (bess_capex * batt_replace_pct) if (bess_kwh > 0 and y == batt_replace_yr) else 0.0
        
        rev_flat = gen * tariff - om - rep
        rev_esc = gen * (tariff * ((1 + tariff_esc) ** (y - 1))) - om - rep
        
        prev_f = cum_flat
        cum_flat += rev_flat
        if payback_flat is None and cum_flat >= 0:
            payback_flat = (y - 1) + (-prev_f / rev_flat)
            
        prev_e = cum_esc
        cum_esc += rev_esc
        if payback_esc is None and cum_esc >= 0:
            payback_esc = (y - 1) + (-prev_e / rev_esc)
            
        cfs_flat.append(rev_flat)
        cfs_esc.append(rev_esc)
        
    return {
        "name": name,
        "kwp": kwp,
        "bess_kwh": bess_kwh,
        "solar_capex": solar_capex,
        "bess_capex": bess_capex,
        "cabling_egp": cabling_egp,
        "total_capex": total_capex,
        "yr1_kwh": yr1_kwh,
        "yr1_rev_flat": yr1_kwh * tariff,
        "yr1_co2_tons": yr1_co2_tons,
        "payback_flat": payback_flat,
        "payback_esc": payback_esc,
        "irr_flat": irr(cfs_flat) * 100,
        "irr_esc": irr(cfs_esc) * 100,
        "net_25yr_flat": sum(cfs_flat),
        "net_25yr_esc": sum(cfs_esc),
    }

scenarios = [
    # 1. Solo House (1 Villa, 8 kWp + 10 kWh LFP)
    model_system("Tier 1: Solo Villa (8 kWp + 10 kWh)", 8, 22000, 0.95, 10, 14000, 0, TARIFF_RES_T7),
    # 2. Micro-Pool: 4 Neighboring Houses (36 kWp on top 2 unshaded roofs + 40 kWh shared LFP)
    model_system("Tier 2: 4-House Micro-Pool (36 kWp + 40 kWh)", 36, 17500, 1.00, 40, 13000, 35000, TARIFF_RES_T7),
    # 3A. 10-Building Solo Baseline (10 x 12 kWp = 120 kWp with 15% avg shading loss + 10 x 15 kWh = 150 kWh)
    model_system("Baseline: 10 Separate Solo Systems (120 kWp + 150 kWh)", 120, 21000, 0.85, 150, 14500, 0, TARIFF_RES_T7),
    # 3B. 10-Building Roof Pool (120 kWp on top 5 unshaded roofs + 120 kWh shared BESS due to load diversity)
    model_system("Tier 3A: 10-Building Roof Pool (120 kWp + 120 kWh)", 120, 16500, 1.00, 120, 12500, 120000, TARIFF_RES_T7),
    # 4. Full Compound Master Microgrid (500 kWp + 500 kWh Containerized LFP BESS)
    model_system("Tier 3B: Full Compound Microgrid (500 kWp + 500 kWh)", 500, 14500, 1.00, 500, 11500, 450000, TARIFF_COM),
]

for s in scenarios:
    print(f"\n=== {s['name']} ===")
    print(f"  CAPEX: Solar={s['solar_capex']:,.0f} | BESS={s['bess_capex']:,.0f} | Cable={s['cabling_egp']:,.0f} | TOTAL={s['total_capex']:,.0f} EGP (${s['total_capex']/USD_EGP:,.0f})")
    print(f"  Yr1 Gen: {s['yr1_kwh']:,.0f} kWh | Yr1 Gross Value: {s['yr1_rev_flat']:,.0f} EGP | Yr1 CO2: {s['yr1_co2_tons']:.1f} t")
    print(f"  Payback (0% esc): {s['payback_flat']:.2f} yrs | Payback (6% esc): {s['payback_esc']:.2f} yrs")
    print(f"  IRR (0% esc): {s['irr_flat']:.1f}% | IRR (6% esc): {s['irr_esc']:.1f}%")
    print(f"  25-Yr Net Profit (0% esc): {s['net_25yr_flat']:,.0f} EGP | (6% esc): {s['net_25yr_esc']:,.0f} EGP")

# Also model EaaS Operator split on Tier 3B Full Compound (500 kWp + 500 kWh):
# Operator sells power at 20% discount to commercial tariff (2.79 * 0.80 = 2.232 EGP/kWh),
# pays Roof Hosts a 10% lease share of gross revenue (0.223 EGP/kWh), keeps 90% net of O&M
print("\n=== EaaS OPERATOR ECONOMICS (500 kWp + 500 kWh Compound) ===")
s_comp = scenarios[-1]
ppa_rate = TARIFF_COM * 0.80  # 2.232 EGP/kWh (20% discount for compound/residents)
host_share = 0.10             # 10% roof lease credit
op_cfs = [-s_comp['total_capex']]
cum = -s_comp['total_capex']
pb = None
for y in range(1, 26):
    gen = s_comp['yr1_kwh'] * ((1 - DEGRADATION) ** (y - 1))
    rate_y = ppa_rate * ((1 + 0.06) ** (y - 1))
    gross = gen * rate_y
    host_fee = gross * host_share
    om = (s_comp['solar_capex'] + s_comp['bess_capex']) * 0.012
    rep = (s_comp['bess_capex'] * 0.55) if y == 13 else 0.0
    net = gross - host_fee - om - rep
    prev = cum
    cum += net
    if pb is None and cum >= 0:
        pb = (y - 1) + (-prev / net)
    op_cfs.append(net)

print(f"  PPA Rate (20% discount to 2.79): {ppa_rate:.3f} EGP/kWh")
print(f"  Yr1 Gross Revenue: {s_comp['yr1_kwh']*ppa_rate:,.0f} EGP | Host Lease (10%): {s_comp['yr1_kwh']*ppa_rate*host_share:,.0f} EGP")
print(f"  Yr1 Resident/HOA Savings (20% disc): {s_comp['yr1_kwh']*(TARIFF_COM - ppa_rate):,.0f} EGP")
print(f"  Operator Payback (6% esc): {pb:.2f} yrs | Operator IRR: {irr(op_cfs)*100:.1f}% | 25-Yr Net Profit: {sum(op_cfs):,.0f} EGP (${sum(op_cfs)/USD_EGP:,.0f})")
