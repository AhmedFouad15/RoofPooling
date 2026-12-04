# 1. Executive Financial Summary

**Roof Pooling** transforms urban rooftop solar from an expensive, fragmented hardware purchase into a scalable, bankable microgrid business model across Greater Cairo. By pooling electricity demand onto only the highest-yielding, unshaded rooftops and centralizing energy storage in an optimally placed shared Lithium Iron Phosphate (LFP) battery hub, Roof Pooling solves the core economic barriers that block solar adoption in dense cities.

This report presents a bottom-up financial, cost, revenue, and regulatory analysis grounded in **2025–2026 Egyptian energy market benchmarks** (EgyptERA tariffs, Global Solar Atlas irradiance for Cairo, local turnkey EPC quotes, and BloombergNEF stationary BESS cost curves).

> [!IMPORTANT]
> <strong>Headline Financial Proof (10-Building Cluster Comparison):</strong> Pooling 120 kWp of solar onto the top 5–6 unshaded roofs with one shared 120 kWh LFP battery cuts total upfront CAPEX by <strong>23.3% (saving 1.095M EGP)</strong>, increases Year-1 electricity output by <strong>17.6%</strong>, shortens payback from 8.4–10.8 years down to <strong>5.7–6.6 years</strong>, and lifts project IRR to <strong>13.6%–20.2%</strong>.
>
> <em>Pilot Calibration Note:</em> This baseline sensitivity report reproduces <code>scripts/calc_financials.py</code> (using the rounded Global Solar Atlas <code>1,804 kWh/kWp/yr</code> Cairo benchmark and <code>500 kWp</code> round capacity). For the live 3D GlobalBuildingAtlas + PVGIS-SARAH3 (<code>1,876.77 kWh/kWp/yr</code>) + IEC 60364 cable-audited Al Dyar pilot figures displayed in the interactive 3D dashboard (<code>493.2 kWp / 490 kWh</code>, <code>14.55M EGP</code> CAPEX, <code>6.61-yr</code> EaaS payback, <code>16.96%</code> IRR, <code>509.0 tCO₂/yr</code>), see <code>docs/source_md/role2_technical_report.md</code> and <code>app/data/scenarios.json</code>.

### Core Business Pillars at a Glance

1. **Asset-Light Intelligence + High-Ticket Orchestration:** Roof Pooling monetizes both software (Geospatial SaaS for EPCs and developers) and deployment (6% pooling engineering margin + Energy-as-a-Service recurring fees).
2. **Immediate Regulatory Fit in Egypt:** By targeting private residential compounds and multi-building clusters under **EgyptERA’s Self-Consumption framework** and sizing compound hubs at **≤ 500 kW** (exempt from formal generation licensing under Electricity Law No. 87 of 2015), projects avoid public-street wheeling bottlenecks and national net-metering cap delays.
3. **Strong 3-Year Startup Economics:** Under an illustrative Greater Cairo rollout scaling from 10 to 69 facilitated projects per year plus B2B SaaS licenses, the platform reaches **3.57M EGP revenue (1.59M EGP EBITDA)** in Year 1 and **23.85M EGP revenue (18.19M EGP EBITDA)** in Year 3.

---

# 2. Market Benchmarks & Cost Assumptions (Egypt 2025–2026)

Every financial model in this report is built on verifiable market parameters rather than arbitrary assumptions. Hardware and tariff figures reflect prevailing Egyptian market conditions at an exchange-rate baseline of **54 EGP per 1 USD**.

## 2.1 Solar Resource & Carbon Baseline (Greater Cairo)

* **Specific PV Yield (PVOUT):** **1,804 kWh / kWp / year** (Global Solar Atlas benchmark for Cairo is ~1,803–1,805 kWh/kWp/yr; Global Horizontal Irradiation ~2,103 kWh/m²/yr; optimum fixed tilt ~26°).
* **Annual Panel Degradation:** **0.5% per year** over a **25-year** operational horizon.
* **Grid Emission Factor:** **0.55 kg CO₂e / kWh** (Egypt natural-gas-heavy grid mix range: 0.53–0.56 kg CO₂e/kWh), meaning each 1 kWp installed in Cairo offsets roughly **0.99 metric tons of CO₂ per year**.

## 2.2 Egyptian Electricity Tariffs (EgyptERA)

Solar savings depend directly on the grid tariff displaced. In Egypt, high-consumption residential households and commercial properties sit in non-subsidized brackets where solar immediately beats grid power:

| Customer Segment | Consumption Bracket | Official Tariff (EGP / kWh) | Relevance to Roof Pooling |
| :--- | :--- | :--- | :--- |
| **Residential Tier 5** | 351 – 650 kWh / month | **2.18 EGP / kWh** | Mid-usage apartments benefiting from pooled daytime offset |
| **Residential Tier 6** | 651 – 1,000 kWh / month | **2.40 EGP / kWh** | Upper-middle urban households & villas |
| **Residential Tier 7** | Above 1,000 kWh / month | **2.74 EGP / kWh** *(flat)* | Unsubsidized flat rate across entire monthly bill; prime target |
| **Commercial Tier 4** | 601 – 1,000 kWh / month | **2.74 EGP / kWh** | Compound retail, clubhouses, offices |
| **Commercial Tier 5** | Above 1,000 kWh / month | **2.79 EGP / kWh** | Compound common loads (pumps, lighting, facilities) |

*Note: Cash-flow models below report both a conservative **0% real tariff escalation** baseline (flat 2.74 / 2.79 EGP/kWh) and a realistic **6% annual nominal tariff escalation** scenario reflecting ongoing energy subsidy phase-outs and inflation.*

## 2.3 Solar PV & LFP Battery CAPEX Benchmarks

| Component & Scale Tier | Market Benchmark Range | Model Baseline Used | What Is Included |
| :--- | :--- | :--- | :--- |
| **Solar PV — Small Residential (3–10 kWp)** | 15,000 – 30,000 EGP/kWp | **22,000 EGP / kWp** | Tier-1 panels, string/hybrid inverter, mounting, cabling, labor |
| **Solar PV — Cluster / Commercial (20–200 kWp)** | 13,000 – 22,000 EGP/kWp | **16,500 – 17,500 EGP / kWp** | Bulk module procurement, pooled string inverters, mounting, EPC |
| **Solar PV — Compound / Large (500 kWp+)** | 11,000 – 18,000 EGP/kWp | **14,500 EGP / kWp** | Industrial-grade procurement, multi-inverter array, protection |
| **Solo Home LFP Battery (5–15 kWh)** | 30,000–60,000 EGP / 5 kWh pack + 20–30% hybrid inverter premium | **14,000 – 14,500 EGP / kWh** | Battery pack, hybrid inverter premium, individual wall enclosure |
| **Shared C&I LFP BESS (40–500 kWh)** | BNEF LFP racks ~$89/kWh; turnkey C&I $250–$550/kWh by scale | **11,500 – 13,000 EGP / kWh** | Modular/containerized LFP, PCS, BMS, thermal & fire safety |
| **Annual O&M + Year-13 BESS Refresh** | 1.0–1.5% CAPEX/yr + mid-life cell augmentation | **1.2% / yr + 55% BESS @ Yr 13** | Inverter servicing, panel cleaning, LFP cell refresh at Year 13 |

> [!NOTE]
> <strong>Why Shared Storage Costs Less Than Solo Batteries:</strong> Beyond bulk hardware pricing, Roof Pooling exploits <strong>load diversity</strong>. Ten individual homes sizing batteries for independent peak consumption need ~150 kWh combined; pooling those ten buildings behind one shared BESS hub achieves equivalent evening coverage with <strong>~120 kWh (20% less total capacity)</strong> because household peaks do not occur simultaneously.

---

# 3. Multi-Scale Cost, Savings & Profit Breakdown

Because **Roof Pooling is scale-agnostic**, the platform serves four distinct deployment tiers. Table 3.1 details the exact CAPEX, energy output, payback period, Internal Rate of Return (IRR), and 25-year net profit across every scale.

## 3.1 Complete Financial Comparison Across Scales

| Metric | Tier 1: Solo Villa (1 House) | Tier 2: 4-House Micro-Pool | Baseline: 10 Separate Solo Systems | Tier 3A: 10-Building Roof Pool | Tier 3B: Full Compound (500 kW) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Solar Capacity (kWp)** | 8 kWp | 36 kWp | 120 kWp (all 10 roofs) | 120 kWp (top 5–6 roofs) | 500 kWp (pooled roofs) |
| **BESS Storage (kWh)** | 10 kWh | 40 kWh | 150 kWh (10 × 15 kWh) | 120 kWh (1 shared hub) | 500 kWh (1 container BESS) |
| **Shading Penalty Assumed** | 5% (average villa) | 0% (top 2 roofs) | 15% (shaded roofs included) | 0% (shadow-filtered) | 0% (shadow-filtered) |
| **Solar CAPEX (EGP)** | 176,000 | 630,000 | 2,520,000 | 1,980,000 | 7,250,000 |
| **Battery CAPEX (EGP)** | 140,000 | 520,000 | 2,175,000 | 1,500,000 | 5,750,000 |
| **Microgrid Cabling (EGP)** | 0 | 35,000 | 0 | 120,000 | 450,000 |
| **Total CAPEX (EGP)** | **316,000 EGP** | **1,185,000 EGP** | **4,695,000 EGP** | **3,600,000 EGP** | **13,450,000 EGP** |
| **Total CAPEX (USD @ 54)** | $5,852 | $21,944 | $86,944 | **$66,667** | **$249,074** |
| **Year-1 Generation (kWh)** | 13,710 kWh | 64,944 kWh | 184,008 kWh | **216,480 kWh** | **902,000 kWh** |
| **Year-1 Bill Value (EGP)** | 37,566 EGP | 177,947 EGP | 504,182 EGP | **593,155 EGP** | **2,516,580 EGP** |
| **Year-1 CO₂ Avoided** | 7.5 tons | 35.7 tons | 101.2 tons | **119.1 tons** | **496.1 tons** |
| **Payback (0% Tariff Esc.)** | 9.58 years | 7.34 years | 10.78 years | **6.63 years** | **5.77 years** |
| **Payback (6% Tariff Esc.)** | 7.64 years | 6.19 years | 8.35 years | **5.68 years** | **5.06 years** |
| **Project IRR (0% / 6% Esc.)** | 8.0% / 14.8% | 11.9% / 18.5% | 6.4% / 13.4% | **13.6% / 20.2%** | **16.1% / 22.6%** |
| **25-Yr Net Profit (0% Esc.)** | 397,115 EGP | 2,375,701 EGP | 4,576,735 EGP | **8,503,335 EGP** | **38,767,936 EGP** |
| **25-Yr Net Profit (6% Esc.)** | 1,425,808 EGP | 7,248,459 EGP | 18,382,883 EGP | **24,745,862 EGP** | **107,680,117 EGP** |

## 3.2 Key Economic Takeaways from the Numbers

* **Why Solo Home Batteries Struggle Alone:** A single villa installing 8 kWp + 10 kWh storage spends **316,000 EGP** and waits **7.6 to 9.6 years** for payback (8.0% flat IRR). Even at 1-house scale, Roof Pooling adds value by flagging shaded roofs early and nudging neighbors toward a **Tier 2 Micro-Pool**.
* **The Micro-Pool Leap (4 Houses):** Grouping just four neighboring houses drops payback to **6.19–7.34 years** and pushes IRR to **11.9%–18.5%**—turning marginal home solar into an attractive investment.
* **The Compound Inflection Point (500 kWp):** At full-compound scale, unit costs drop to 14,500 EGP/kWp (solar) and 11,500 EGP/kWh (BESS), generating **902,000 kWh/year** and paying back in **5.06–5.77 years** with a **22.6% IRR** under 6% tariff escalation.

---

# 4. Business Model & Revenue Engine

Roof Pooling is structured as a **hybrid B2B2C platform**: it uses proprietary 3D geospatial optimization as a customer-acquisition wedge and captures revenue across three complementary layers—software, turnkey engineering margin, and recurring energy services.

## 4.1 Three-Layer Monetization Architecture

| Revenue Layer | Target Buyer | Pricing & Margin Structure | Strategic Role |
| :--- | :--- | :--- | :--- |
| **1. Geospatial SaaS Platform** | Solar EPCs, ESCOs, urban developers | **15,000 EGP / month** (180,000 EGP/yr) per enterprise seat for unlimited 3D shading, roof pooling, and optimal battery siting | High-margin (~85%+) recurring software revenue; cuts site-survey time from days to seconds |
| **2. Pooled Design & EPC Margin** | Self-funded villa clusters, developers, EPC partners | **6% engineering, spatial optimization & orchestration fee** on facilitated system CAPEX | Monetizes immediate hardware deployment without holding heavy construction payroll |
| **3. EaaS / Shared Microgrid Management** | Residential compounds, HOAs, SPV energy investors | **250,000 EGP / year** per managed compound for energy billing, battery dispatch analytics, and O&M oversight *(or direct SPV equity yield)* | Creates sticky 15–25 year recurring cash flow tied to energy savings |

## 4.2 Deep Dive: The Energy-as-a-Service (EaaS) Compound Deal

Most residents and HOAs hesitate to spend **13.45M EGP** upfront. Under Roof Pooling’s **EaaS / Zero-CAPEX model**, a developer, energy SPV, or infrastructure partner funds the 500 kWp + 500 kWh compound microgrid, while Roof Pooling orchestrates the siting, billing split, and dispatch.

Here is how the cash flows divide cleanly among all three parties in a **500 kWp Compound Pilot** (assuming a **20% power discount** below the 2.79 EGP/kWh commercial rate, i.e., **2.232 EGP/kWh**):

| Stakeholder | Financial Role | Year-1 Impact (EGP) | Value Proposition |
| :--- | :--- | :--- | :--- |
| **Compound HOA & Participating Residents** | Zero upfront CAPEX; buy pooled solar + battery power at **2.232 EGP/kWh** (20% below grid) | **+503,316 EGP saved** in Year 1 *(rising each year with grid tariffs)* | Immediate utility bill cut plus clean peak-hour resilience |
| **Sunny Roof Hosts** *(Top-Ranked Buildings)* | Lease unshaded roof space to the microgrid pool | **+201,326 EGP / year** *(10% gross revenue credit)* | Passive income / HOA fee offset for unused concrete roofs |
| **EaaS Operator / SPV Investor** | Funds **13,450,000 EGP** CAPEX; pays 10% host lease + 156,000 EGP/yr O&M + Yr-13 BESS refresh | **1,655,938 EGP** Year-1 net operating cash flow | **6.82-year payback**, **16.8% IRR**, and **71.79M EGP ($1.33M)** 25-year net profit |

> [!TIP]
> <strong>Why Investors Prefer Roof Pooling Over Standard Solar Loans:</strong> In a compound EaaS contract, revenue is backed by physical real estate electricity demand and secured through the compound’s master HOA/facility billing structure—reducing individual homeowner default risk while locking in a 16.8%+ IRR.

---

# 5. Three-Year Startup Financial Projection (Platform P&L)

To evaluate **Roof Pooling as a scalable business** (rather than a single solar installation), Table 5.1 models the operating company’s 3-year Profit & Loss across Greater Cairo.

### Key Operational Assumptions (Illustrative Growth Trajectory)

* **SaaS Growth:** Scales from **8 B2B clients** (Year 1) → **22 clients** (Year 2) → **45 clients** (Year 3) at 180,000 EGP/year per account.
* **Facilitated Microgrid Deployments:**
  * **Year 1:** 6 micro-pools + 3 ten-building clusters + 1 full compound (**31.36M EGP** project volume).
  * **Year 2:** 18 micro-pools + 10 clusters + 3 compounds (**97.68M EGP** project volume).
  * **Year 3:** 40 micro-pools + 22 clusters + 7 compounds (**220.75M EGP** project volume).
* **Lean Cost Structure:** Starts with a 4-person Cairo core team (GIS/AI, Full-Stack, Energy Engineer, Business Development) growing to 9 staff by Year 3, plus cloud/mapping infrastructure and B2B outreach budgets.

## 5.1 Projected 3-Year Income Statement (EGP & USD Equivalent)

| Line Item | Year 1 (Pilot & Launch) | Year 2 (Cairo Scale-Up) | Year 3 (Regional Expansion) |
| :--- | :--- | :--- | :--- |
| **Active SaaS Clients** | 8 | 22 | 45 |
| **Facilitated CAPEX Volume** | 31,360,000 EGP | 97,680,000 EGP | 220,750,000 EGP |
| **1. Geospatial SaaS Revenue** | 1,440,000 EGP | 3,960,000 EGP | 8,100,000 EGP |
| **2. Pooling & EPC Design Fees (6%)** | 1,881,600 EGP | 5,860,800 EGP | 13,245,000 EGP |
| **3. EaaS Platform Mgmt Fees** | 250,000 EGP | 1,000,000 EGP | 2,500,000 EGP |
| **Total Platform Revenue (EGP)** | **3,571,600 EGP** | **10,820,800 EGP** | **23,845,000 EGP** |
| **Total Platform Revenue (USD @ 54)** | *$66,141* | *$200,385* | *$441,574* |
| **Team & Engineering Payroll** | (1,440,000 EGP) | (2,400,000 EGP) | (3,840,000 EGP) |
| **Cloud, GIS Compute & Imagery APIs** | (240,000 EGP) | (420,000 EGP) | (720,000 EGP) |
| **Sales, Legal & Pilot Marketing** | (300,000 EGP) | (600,000 EGP) | (1,100,000 EGP) |
| **Total Operating Expenses (OPEX)** | **(1,980,000 EGP)** | **(3,420,000 EGP)** | **(5,660,000 EGP)** |
| **Operating Profit (EBITDA)** | **1,591,600 EGP** | **7,400,800 EGP** | **18,185,000 EGP** |
| **Operating Profit (USD @ 54)** | *$29,474* | *$137,052* | *$336,759* |
| **EBITDA Margin (%)** | **44.6%** | **68.4%** | **76.3%** |

Because the platform software and 3D spatial algorithms scale with near-zero marginal cost across new Greater Cairo districts, EBITDA margin expands from **44.6% in Year 1** to **76.3% by Year 3** without requiring the company to carry balance-sheet hardware inventory.

---

# 6. Regulatory Compliance, Risks & Mitigation

Deploying shared solar and storage in Egypt requires careful alignment with **EgyptERA** rules, FX realities, and physical roof constraints.

| Risk / Regulatory Factor | Real-World Constraint in Egypt | How Roof Pooling Mitigates It |
| :--- | :--- | :--- |
| **Peer-to-Peer Grid Wheeling Limits** | Selling electricity across public streets faces regulatory friction and local distribution headroom caps (1,000 MW net-metering ceiling) | Prioritize **gated compounds & private clusters** operating under EgyptERA **Self-Consumption** rules behind master/internal networks with zero public grid export |
| **Generation Licensing Threshold** | Systems ≥ 500 kW require full EETC/distribution feasibility studies and formal generation licenses | Size modular compound hubs at **≤ 500 kW** (license-exempt under Electricity Law No. 87 of 2015, requiring only NREA qualification & utility sign-off) |
| **BESS Fire & Safety Compliance** | Storage systems crossing **100 kWh** require stricter safety, thermal management, and protection engineering | Spatial battery algorithm restricts BESS placement to **open utility/parking zones** with road access, away from residential lobbies, using thermal-safe **LFP** enclosures |
| **USD / EGP Exchange-Rate Volatility** | Imported PV modules, inverters, and LFP cells track USD pricing (~54 EGP/USD) | Model conservative **0% escalation** sensitivity alongside 6% tariff escalation; source compliant local mounting/cabling (meeting **25% local content** benchmarks) |
| **Outdated Map Imagery & Roof Clutter** | Static 3D footprints do not show water tanks, AC compressors, or recently built floors | Apply a **60% Cairo roof usability factor**, cross-verify candidates with recent satellite/Street View imagery, and require physical structural sign-off prior to installation |

---

# 7. Conclusion

Roof Pooling converts Cairo’s most underutilized urban real estate—unshaded concrete rooftops—into a high-yield shared energy network. Grounded in real Egyptian electricity tariffs (**2.74–2.79 EGP/kWh**), verified Cairo solar output (**1,804 kWh/kWp/yr**), and competitive LFP storage economics, the model cuts system CAPEX by **~23%**, achieves a **5.1–6.6 year payback**, and unlocks a **~16.8%–22.6% IRR** for compound operators and investors while delivering immediate savings and cleaner air to Greater Cairo residents.
