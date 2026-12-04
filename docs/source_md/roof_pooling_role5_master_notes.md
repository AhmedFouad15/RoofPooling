# Roof Pooling — Role 5 Master Notes: Audited Pilot Case, Market Benchmarks & Judge Q&A Defense

**Owner:** Ahmed Fouad (Lead) | **Contributors:** Mark Fahim, Shahed Saad Alhaj  
**Track:** GIW26 Track 2 — *Rooftop Solar + Shared Battery Storage (No EV Charging)*

---

## 1. Verified Egypt Market Benchmarks (2024–2026)

* **FX Baseline (CBE):** ~`53.85–53.99 EGP / 1 USD` (model uses `54 EGP/USD`).
* **EgyptERA Tariffs & Fixed Monthly Service Fees:**
  * Residential Tier 5 (`351–650 kWh`): `2.14–2.18 EGP/kWh` (+ `15 EGP/mo`)
  * Residential Tier 6 (`651–1,000 kWh`): `2.40–2.41 EGP/kWh` (+ `25 EGP/mo`, flat from 0 kWh once crossed)
  * Residential Tier 7 (`> 1,000 kWh`): **`2.74 EGP/kWh`** (+ `40 EGP/mo`, flat from 0 kWh on entire bill)
  * Commercial Tier 5 (`> 1,000 kWh`): **`2.79 EGP/kWh`** (+ `100 EGP/mo`)
* **New Cairo Underground Cabling & Trenching (Verified Elsewedy LV XLPE SWA):**
  * Trenching & civil works (70–80 cm, New Cairo soil/interlock): `150–400+ EGP/linear m`
  * Elsewedy Armored Aluminum `4×25–35 mm²`: `280–390 EGP/m` (40–50% cheaper than copper `662–1,070 EGP/m`)
  * Derived installed aluminum feeder total: `~430–790 EGP/m`
* **LFP BESS Pricing & Thermal Reality:**
  * Global BNEF stationary LFP pack avg: `$70/kWh`; C&I turnkey BESS: `$250–$600+/kWh`
  * Local Egyptian 5 kWh LFP retail modules (hardware only): Deye `60k–80k EGP`, Pylontech `65k–85k EGP`, Huawei LUNA2000 `75k–95k+ EGP`
  * **Cairo Heat Constraint:** NASA POWER `T2M_MAX` reaches `45.49 °C` (Jun 2024), which can cut uncooled battery life 30–50%. Model specifies **liquid-cooled LFP** in **UL 9540A / NFPA 855** outdoor enclosures + a conservative **Year-10 50% desert rack refresh**.
* **Financing, Taxes & Customs:**
  * CBE policy rates: `20–21%`; commercial EGP solar loans: `23–25.75%`
  * **CBE Subsidized SME Green Track:** `5%` decreasing interest
  * **EBRD GEFF Egypt:** Loans + **`10%–15%` EU/GCF cashback completion grant**
  * **Presidential Decree 184/2013:** `2%` preferential customs duty on PV panels & inverters (`22.5%` CIT, `14%` standard VAT)

---

## 2. Empirical New Cairo Pilot Audit (`Al Dyar Compound` & `5th Settlement`)

Run `python scripts/audit_real_pilot.py` to reproduce the initial OSM-footprint (`490 kWp`) baseline below *(subsequently superseded by the full GlobalBuildingAtlas 3D + 108-ray shading + IEC 60364 cable-audited **`493.2 kWp / 490 kWh`** compact cluster in `scripts/role2_bess_stage2.py` at **`14.55M EGP`** CAPEX, **`6.61 yr`** payback, **`16.96%`** EaaS IRR, and **`509.0 tCO₂/yr`**)*:

* **Live PVGIS v5.3 (`lat=30.005, lon=31.465`, 26° tilt, 14% loss):** `1,876.77 kWh/kWp/yr` (`2,230.36 kWh/m²/yr` GHI)
* **Al Dyar Compound (`way 251573210`):** `123` buildings (`31,865.5 m²` total roof), `42.23 km` roads, `7` garden/open zones (`22,600 m²`)
* **Top 25 Pooled Roofs (`8,357.8 m²` raw → `5,014.7 m²` usable @ 60% → sized at `490 kWp`, `< 500 kW` Law No. 87/2015 license-exempt):**
  * CAPEX: `7.105M` solar (`14,500 EGP/kWp`) + `6.125M` BESS (`490 kWh @ 12,500 EGP/kWh`) + `450k` Al trenching = **`13,680,000 EGP` (`$253,333`)**
  * Year-1 Generation: **`919,617 kWh`** | Year-1 CO₂ Avoided: **`505.8 metric tons`**
  * EaaS Deal (`20%` discount @ `2.232 EGP/kWh` + `10%` host credit): **`513,146 EGP/yr`** resident savings | **`205,259 EGP/yr`** host credits
  * Conservative (0% esc, Yr-10 refresh): `8.36 yr` payback | `9.5%` IRR | `20.98M EGP` 25-yr net
  * Base Case (6% tariff esc, Yr-10 refresh): `6.85 yr` payback | `16.4%` IRR | `71.57M EGP` 25-yr net
  * Bankable Case (6% esc + 12.5% EBRD GEFF grant): `6.12 yr` payback | `18.3%` unlevered IRR (`24%+` levered with green debt) | `73.28M EGP` 25-yr net

---

## 3. Top 6 Judge & Investor Q&A Rebuttals

1. **P2P Grid Wheeling Limits:** Public-street P2P (**Circular No. 2/2024**) is still maturing—Phase 1 targets **gated compounds under Circular No. 3/2023** (behind-the-meter private networks / master meters, `< 500 kW` Law 87 exempt).
2. **Roof Ownership & Holdouts:** Under **Unified Building Law No. 119 of 2008 (Ch. 4)**, multi-unit roofs (*El-Sath*) are common property administered by the **Occupants' Union**, and compound clubhouses/parking sit under the **HOA/Developer**. Only the top 20–50% unshaded roofs host panels; others participate as zero-hardware off-takers.
3. **Tenant Turnover:** Agreements attach to the **property meter & HOA/Developer**, not individual transient tenants—keeping churn below 3–8%.
4. **25-Year Future Neighbor Shading:** Phase 1 targets **NUCA-planned New Cairo compounds** with master-plan height caps (typically G+3), plus dynamic multi-roof load rebalancing.
5. **BESS Fire Safety at 45°C:** **LFP** chemistry inside **UL 9540A / NFPA 855** liquid-cooled outdoor enclosures (`15–35°C` cell band) + hard Stage-2 building exclusion masks & `≤ 25 m` road access.
6. **USD/EGP Currency Mismatch:** Dual-indexed ESAs + rising EGP tariff ceilings (`2.74–2.79 EGP/kWh`) + local EGP green bank debt (**EBRD GEFF / CBE 5% SME**).
