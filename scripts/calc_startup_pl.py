# Illustrative 3-Year Roof Pooling Startup Revenue & Profit Projection
# Revenue Streams:
# 1. Geospatial SaaS Subscriptions (Solar EPCs / Developers): 15,000 EGP/mo (180k EGP/yr per B2B account)
# 2. Turnkey Pooled EPC / Design & Orchestration Fee: 6% engineering+orchestration fee on pooled projects facilitated
#    Avg Tier-2 Micro-Pool = 1.185M EGP; Avg Tier-3A Cluster = 3.6M EGP; Avg Tier-3B Compound = 13.45M EGP
# 3. EaaS Asset Management / SPV Margin: 25% share of Year-1+ net EaaS operating margin on managed compounds (or direct SPV profit)

years = [1, 2, 3]
saas_clients = [8, 22, 45]
saas_arpu_yr = 180_000  # 15,000 EGP/month

# Facilitated CAPEX volume (Micro-pools + Clusters + Compounds)
micropools = [6, 18, 40]      # x 1.185M EGP
clusters = [3, 10, 22]        # x 3.600M EGP
compounds = [1, 3, 7]         # x 13.450M EGP

design_fee_rate = 0.06        # 6% design, spatial optimization & EPC margin
eaas_mgmt_compounds = [1, 4, 10]  # cumulative managed compounds paying 250,000 EGP/yr platform & O&M mgmt fee
eaas_fee_per_comp = 250_000

# Operating Costs (Lean Cairo Tech + GIS + BD Team)
team_cost = [1_440_000, 2_400_000, 3_840_000]  # e.g., 4 -> 6 -> 9 staff
cloud_data = [240_000, 420_000, 720_000]       # Cloud, Map/API, QGIS compute
sales_mktg = [300_000, 600_000, 1_100_000]     # B2B outreach, compound pilots, legal

print("Year | SaaS Rev | EPC/Design Fee | EaaS Mgmt | Total Rev | Total OPEX | EBITDA | Margin")
for i in range(3):
    r_saas = saas_clients[i] * saas_arpu_yr
    vol = micropools[i]*1_185_000 + clusters[i]*3_600_000 + compounds[i]*13_450_000
    r_epc = vol * design_fee_rate
    r_eaas = eaas_mgmt_compounds[i] * eaas_fee_per_comp
    tot_rev = r_saas + r_epc + r_eaas
    opex = team_cost[i] + cloud_data[i] + sales_mktg[i]
    ebitda = tot_rev - opex
    margin = (ebitda / tot_rev) * 100
    print(f"Y{i+1} | {r_saas:,.0f} | {r_epc:,.0f} | {r_eaas:,.0f} | {tot_rev:,.0f} | {opex:,.0f} | {ebitda:,.0f} | {margin:.1f}%")
    print(f"   Facilitated Project Volume: {vol:,.0f} EGP (${vol/54:,.0f})")
