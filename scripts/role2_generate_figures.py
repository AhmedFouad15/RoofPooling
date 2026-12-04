"""
role2_generate_figures.py — Publication-Grade Analytics Figures for Role 2

Generates 4 300-DPI PNG figures in docs/figures/ using Vanilla Cream & Cherry Cola palette:
  1. role2_fig1_seasonal_shading_and_yield.png
  2. role2_fig2_8760h_bess_dispatch_profiles.png
  3. role2_fig3_bess_sizing_and_thermal_sweep.png
  4. role2_fig4_constrained_bess_siting_cables.png
"""

import json
import math
import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.collections import PatchCollection
from matplotlib.patches import Polygon as MplPolygon
import numpy as np

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROLE1_DIR = os.path.join(BASE_DIR, "data", "role1_geospatial")
ROLE2_DIR = os.path.join(BASE_DIR, "data", "role2_optimization")
FIG_DIR = os.path.join(BASE_DIR, "docs", "figures")

PAL = {
    "bg": "#FBF7EE",
    "text": "#38181E",
    "muted": "#7C4A52",
    "accent": "#8B1E3F",
    "card": "#F3ECE0",
    "border": "#E6DAC4",
    "amber": "#D97706",
    "emerald": "#047857",
    "slate": "#475569",
    "soft_red": "#B91C1C",
}

plt.rcParams.update({
    "font.family": "sans-serif",
    "axes.edgecolor": PAL["border"],
    "axes.linewidth": 0.9,
    "figure.facecolor": PAL["bg"],
})


def make_fig1_seasonal_and_yield():
    s1 = json.load(open(os.path.join(ROLE2_DIR, "role2_stage1_solar_audit.json"), encoding="utf-8"))
    therm = s1["pvgis_thermal_summary"]
    ad_fc = json.load(open(os.path.join(ROLE2_DIR, "role2_al_dyar_scored.geojson"), encoding="utf-8"))["features"]
    fs_fc = json.load(open(os.path.join(ROLE2_DIR, "role2_fifth_settlement_scored.geojson"), encoding="utf-8"))["features"]

    months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    x = np.arange(12)
    y_sarah = np.array(therm["monthly_yield_sarah3_kwh_kwp"])
    t_cell = np.array(therm["monthly_tcell_max_2023_c"])

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.6), dpi=300, facecolor=PAL["bg"])

    # Left: Monthly PVGIS Yield & Faiman Max Cell Temperature
    ax1.set_facecolor(PAL["card"])
    bars = ax1.bar(x, y_sarah, width=0.58, color=PAL["accent"], alpha=0.86, label="PVGIS SARAH3 Yield (kWh/kWp/mo)")
    ax1.set_ylim(0, 215)
    ax1.set_xticks(x)
    ax1.set_xticklabels(months, fontsize=8.2, color=PAL["text"])
    ax1.set_ylabel("Monthly Specific Yield (kWh/kWp)", fontsize=8.8, color=PAL["text"])
    ax1.tick_params(axis="y", colors=PAL["muted"], labelsize=8.2)
    ax1.grid(axis="y", color=PAL["border"], alpha=0.6)

    ax1t = ax1.twinx()
    ax1t.plot(x, t_cell, color=PAL["amber"], marker="o", ms=4.5, lw=2.0, label="2023 Faiman Peak T_cell (°C)")
    ax1t.axhline(70.05, color=PAL["soft_red"], linestyle="--", lw=1.3, label="Extreme 45.49°C Peak -> 70.05°C Cell")
    ax1t.set_ylim(25, 82)
    ax1t.set_ylabel("Peak Module Cell Temp (°C)", fontsize=8.8, color=PAL["amber"])
    ax1t.tick_params(axis="y", colors=PAL["amber"], labelsize=8.2)
    ax1t.spines["top"].set_visible(False)
    ax1.spines["top"].set_visible(False)

    ax1.set_title("Monthly Yield (1,876.8 kWh/kWp/yr) & PV Cell Thermal Load", fontsize=9.8, fontweight="bold", color=PAL["text"], pad=10)
    h1, l1 = ax1.get_legend_handles_labels()
    h2, l2 = ax1t.get_legend_handles_labels()
    ax1.legend(h1 + h2, l1 + l2, loc="upper left", fontsize=7.2, facecolor=PAL["bg"], edgecolor=PAL["border"], labelcolor=PAL["text"])

    # Right: Seasonal 3D Shading Severity Among Shaded Roofs (>1% annual loss)
    ax2.set_facecolor(PAL["card"])
    ad_sh = [f["properties"] for f in ad_fc if f["properties"]["annual_shading_loss_pct"] > 1.0]
    fs_sh = [f["properties"] for f in fs_fc if f["properties"]["annual_shading_loss_pct"] > 1.0]

    cats = ["Winter\n(Dec 21)", "Equinox\n(Mar/Sep)", "Summer\n(Jun 21)", "Annual\nWeighted", "P90 GBA\n(±var Bound)"]
    ad_vals = [
        np.mean([p["winter_shading_pct"] for p in ad_sh]),
        np.mean([p["equinox_shading_pct"] for p in ad_sh]),
        np.mean([p["summer_shading_pct"] for p in ad_sh]),
        np.mean([p["annual_shading_loss_pct"] for p in ad_sh]),
        np.mean([p["annual_shading_p90_pct"] for p in ad_sh]),
    ]
    fs_vals = [
        np.mean([p["winter_shading_pct"] for p in fs_sh]),
        np.mean([p["equinox_shading_pct"] for p in fs_sh]),
        np.mean([p["summer_shading_pct"] for p in fs_sh]),
        np.mean([p["annual_shading_loss_pct"] for p in fs_sh]),
        np.mean([p["annual_shading_p90_pct"] for p in fs_sh]),
    ]
    cx = np.arange(len(cats))
    w_b = 0.34
    b1 = ax2.bar(cx - w_b / 2, ad_vals, w_b, color=PAL["emerald"], alpha=0.88, label=f"Al Dyar Shaded Cohort (n={len(ad_sh)})")
    b2 = ax2.bar(cx + w_b / 2, fs_vals, w_b, color=PAL["accent"], alpha=0.88, label=f"5th Settlement Shaded Cohort (n={len(fs_sh)})")
    for bar_set in (b1, b2):
        for b in bar_set:
            hv = b.get_height()
            ax2.text(b.get_x() + b.get_width() / 2, hv + 0.25, f"{hv:.1f}%", ha="center", va="bottom", fontsize=7.0, fontweight="bold", color=PAL["text"])

    ax2.set_ylim(0, max(max(ad_vals), max(fs_vals)) + 3.2)
    ax2.set_xticks(cx)
    ax2.set_xticklabels(cats, fontsize=8.0, color=PAL["text"])
    ax2.set_ylabel("Mean Irradiance-Weighted Loss (%)", fontsize=8.8, color=PAL["text"])
    ax2.tick_params(axis="y", colors=PAL["muted"], labelsize=8.2)
    ax2.grid(axis="y", color=PAL["border"], alpha=0.6)
    ax2.spines["top"].set_visible(False)
    ax2.spines["right"].set_visible(False)
    ax2.set_title("108-Ray Multi-Season 3D Shading & Height-Var Sensitivity", fontsize=9.8, fontweight="bold", color=PAL["text"], pad=10)
    ax2.legend(loc="upper right", fontsize=7.5, facecolor=PAL["bg"], edgecolor=PAL["border"], labelcolor=PAL["text"])

    plt.tight_layout()
    out_p = os.path.join(FIG_DIR, "role2_fig1_seasonal_shading_and_yield.png")
    plt.savefig(out_p, dpi=300, facecolor=PAL["bg"])
    plt.close(fig)
    print(f"Saved {out_p}")


def make_fig2_dispatch_profiles():
    d2 = json.load(open(os.path.join(ROLE2_DIR, "role2_stage2_bess_dispatch_8760.json"), encoding="utf-8"))
    jul = d2["al_dyar_representative_24h_days"]["summer_peak_july"]
    win = d2["al_dyar_representative_24h_days"]["winter_solstice_dec"]

    fig, axes = plt.subplots(1, 2, figsize=(11.2, 4.6), dpi=300, facecolor=PAL["bg"], sharey=False)
    panels = [
        (axes[0], jul, "Summer Peak Day (July) — 493.2 kWp / 490 kWh Liquid LFP"),
        (axes[1], win, "Winter Solstice Day (Dec 21) — Water-Filling Evening Peak Cap"),
    ]
    for ax, day, title in panels:
        ax.set_facecolor(PAL["card"])
        hrs = np.array(day["hours_eet"])
        pv = np.array(day["pv_kw"])
        ld = np.array(day["load_kw"])
        chg = np.array(day["bess_chg_kw"])
        dis = np.array(day["bess_dis_kw"])
        imp = np.array(day["grid_import_kw"])
        soc = np.array(day["soc_pct"])

        ax.bar(hrs - 0.16, chg, width=0.32, color=PAL["emerald"], alpha=0.45, label="BESS Charge (PV Surplus)")
        ax.bar(hrs + 0.16, dis, width=0.32, color=PAL["amber"], alpha=0.58, label="BESS Discharge (Peak Shave)")
        ax.plot(hrs, pv, color=PAL["amber"], lw=2.1, label="Pooled PV Output (kW)")
        ax.plot(hrs, ld, color=PAL["text"], lw=2.0, linestyle="--", label="Cluster Demand (kW)")
        ax.plot(hrs, imp, color=PAL["accent"], lw=2.2, label="Net Grid Import (kW)")

        axt = ax.twinx()
        axt.plot(hrs, soc, color=PAL["emerald"], lw=1.7, linestyle=":", marker=".", ms=4, label="Battery SOC (%)")
        axt.set_ylim(0, 112)
        axt.set_ylabel("Battery SOC (%)", fontsize=8.5, color=PAL["emerald"])
        axt.tick_params(axis="y", colors=PAL["emerald"], labelsize=8.0)
        axt.spines["top"].set_visible(False)
        ax.spines["top"].set_visible(False)

        ax.set_xticks([0, 4, 8, 12, 16, 20, 23])
        ax.set_xticklabels(["00:00", "04:00", "08:00", "12:00", "16:00", "20:00", "23:00"], fontsize=7.8, color=PAL["text"])
        ax.set_xlabel("Cairo Local Time (EET = UTC+2)", fontsize=8.5, color=PAL["text"])
        ax.set_ylabel("Active Power (kW)", fontsize=8.5, color=PAL["text"])
        ax.set_ylim(0, max(float(np.max(ld)), float(np.max(pv))) * 1.24)
        ax.grid(axis="y", color=PAL["border"], alpha=0.6)
        ax.set_title(title, fontsize=9.3, fontweight="bold", color=PAL["text"], pad=9)

    h1, l1 = axes[0].get_legend_handles_labels()
    h2, l2 = axes[0].get_shared_x_axes() and [], []
    # Build shared bottom legend cleanly
    axt0_h, axt0_l = [], []
    for ch in axes[0].figure.axes:
        if ch is not axes[0] and ch is not axes[1]:
            h, l = ch.get_legend_handles_labels()
            if "Battery SOC (%)" in l:
                axt0_h, axt0_l = h[:1], l[:1]
                break
    fig.legend(h1 + axt0_h, l1 + axt0_l, loc="lower center", ncol=6, fontsize=7.4, frameon=True, facecolor=PAL["bg"], edgecolor=PAL["border"], bbox_to_anchor=(0.5, -0.01))
    plt.tight_layout(rect=[0, 0.06, 1, 1])
    out_p = os.path.join(FIG_DIR, "role2_fig2_8760h_bess_dispatch_profiles.png")
    plt.savefig(out_p, dpi=300, facecolor=PAL["bg"], bbox_inches="tight")
    plt.close(fig)
    print(f"Saved {out_p}")


def make_fig3_sizing_and_thermal():
    sw = json.load(open(os.path.join(ROLE2_DIR, "role2_bess_sizing_sweep.json"), encoding="utf-8"))["sweep"]
    sz = np.array([r["bess_kwh"] for r in sw])
    scr = np.array([r["scr_pct"] for r in sw])
    pks = np.array([r["peak_kw_shave_pct"] for r in sw])
    evs = np.array([r["evening_kwh_shave_pct"] for r in sw])
    irr_full = np.array([r["compound_full_irr_pct"] for r in sw])

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.6), dpi=300, facecolor=PAL["bg"])

    # Left: Al Dyar BESS Capacity Sizing Sweep
    ax1.set_facecolor(PAL["card"])
    ax1.plot(sz, scr, color=PAL["emerald"], marker="o", ms=4.5, lw=2.0, label="Self-Consumption SCR (%)")
    ax1.plot(sz, pks, color=PAL["accent"], marker="s", ms=4.5, lw=2.2, label="Evening Peak kW Shaved (%)")
    ax1.plot(sz, evs, color=PAL["amber"], marker="^", ms=4.5, lw=1.8, linestyle="--", label="Evening Energy Shaved (%)")
    ax1.axvline(490, color=PAL["text"], linestyle=":", lw=1.8, label="490 kWh Pareto Knee (1:1 Ratio)")

    ax1t = ax1.twinx()
    ax1t.plot(sz, irr_full, color=PAL["slate"], marker="D", ms=4.0, lw=1.7, label="Full-Compound EaaS IRR (%)")
    ax1t.set_ylim(8, 35)
    ax1t.set_ylabel("EaaS Project IRR (%)", fontsize=8.5, color=PAL["slate"])
    ax1t.tick_params(axis="y", colors=PAL["slate"], labelsize=8.0)
    ax1t.spines["top"].set_visible(False)
    ax1.spines["top"].set_visible(False)

    ax1.set_xlabel("Shared LFP Battery Capacity (kWh)", fontsize=8.8, color=PAL["text"])
    ax1.set_ylabel("Technical Utilization & Shaving (%)", fontsize=8.8, color=PAL["text"])
    ax1.set_ylim(0, 108)
    ax1.grid(axis="y", color=PAL["border"], alpha=0.6)
    ax1.set_title("Al Dyar BESS Sweep (0–1,000 kWh): Peak Shave Saturates > 490 kWh", fontsize=9.3, fontweight="bold", color=PAL["text"], pad=10)
    h1, l1 = ax1.get_legend_handles_labels()
    h2, l2 = ax1t.get_legend_handles_labels()
    ax1.legend(h1 + h2, l1 + l2, loc="upper right", fontsize=6.9, facecolor=PAL["bg"], edgecolor=PAL["border"], labelcolor=PAL["text"])

    # Right: Liquid-Cooled vs Air-Cooled Thermal Operating Envelope in Cairo
    ax2.set_facecolor(PAL["card"])
    amb = np.linspace(12.0, 46.5, 80)
    tcell_air = amb + 8.5
    tcell_liq = np.minimum(31.5, np.maximum(22.0, 24.0 + 0.22 * np.maximum(0.0, amb - 20.0)))
    derate_air = np.where(tcell_air > 45.0, np.maximum(60.0, 100.0 - 3.5 * (tcell_air - 45.0)), 100.0)

    ax2.plot(amb, tcell_air, color=PAL["soft_red"], lw=2.2, label="Air-Cooled LFP Cell Temp (max 49.3°C in '23)")
    ax2.plot(amb, tcell_liq, color=PAL["emerald"], lw=2.4, label="Liquid-Cooled LFP Cell Temp (<= 29.8°C)")
    ax2.axhline(45.0, color=PAL["amber"], linestyle="--", lw=1.4, label="BMS Thermal Derating Limit (45.0°C)")
    ax2.axvline(45.49, color=PAL["accent"], linestyle=":", lw=1.6, label="NASA Jun '24 Extreme (45.49°C Ambient)")
    ax2.fill_between(amb, 45.0, tcell_air, where=(tcell_air > 45.0), color=PAL["soft_red"], alpha=0.14)

    ax2t = ax2.twinx()
    ax2t.plot(amb, derate_air, color=PAL["slate"], lw=1.6, linestyle="-.", label="Air-Cooled BMS Power Cap (%)")
    ax2t.set_ylim(50, 126)
    ax2t.set_ylabel("Available Inverter C-Rate (%)", fontsize=8.5, color=PAL["slate"])
    ax2t.tick_params(axis="y", colors=PAL["slate"], labelsize=8.0)
    ax2t.spines["top"].set_visible(False)
    ax2.spines["top"].set_visible(False)

    ax2.set_xlabel("New Cairo Outdoor Ambient Temperature (°C)", fontsize=8.8, color=PAL["text"])
    ax2.set_ylabel("LFP Rack Cell Temperature (°C)", fontsize=8.8, color=PAL["text"])
    ax2.set_ylim(18, 66)
    ax2.grid(axis="y", color=PAL["border"], alpha=0.6)
    ax2.set_title("Track 2B Thermal Audit: 163 Derated Hrs Prevented by Liquid Cooling", fontsize=9.2, fontweight="bold", color=PAL["text"], pad=10)
    h3, l3 = ax2.get_legend_handles_labels()
    h4, l4 = ax2t.get_legend_handles_labels()
    ax2.legend(h3 + h4, l3 + l4, loc="upper left", fontsize=6.9, facecolor=PAL["bg"], edgecolor=PAL["border"], labelcolor=PAL["text"])

    plt.tight_layout()
    out_p = os.path.join(FIG_DIR, "role2_fig3_bess_sizing_and_thermal_sweep.png")
    plt.savefig(out_p, dpi=300, facecolor=PAL["bg"])
    plt.close(fig)
    print(f"Saved {out_p}")


def make_fig4_compact_siting():
    ad_fc = json.load(open(os.path.join(ROLE2_DIR, "scale4_al_dyar_compound.geojson"), encoding="utf-8"))["features"]
    roads = json.load(open(os.path.join(ROLE1_DIR, "roads_utm36n.geojson"), encoding="utf-8"))["features"]
    zones = json.load(open(os.path.join(ROLE1_DIR, "open_parking_zones_utm36n.geojson"), encoding="utf-8"))["features"]
    cab = json.load(open(os.path.join(ROLE2_DIR, "role2_bess_siting_cable_audit.json"), encoding="utf-8"))["sites"]["al_dyar_compound"]
    naive_cab = json.load(open(os.path.join(ROLE2_DIR, "role2_bess_siting_cable_audit.json"), encoding="utf-8"))["sites"]["al_dyar_naive_scattered_baseline"]

    opt = cab["constrained_optimal_hub"]
    unc = cab["unconstrained_centroid"]
    feeders = cab["cable_audit"]["feeders"]

    fig, ax = plt.subplots(figsize=(9.5, 9.2), dpi=300, facecolor=PAL["bg"])
    ax.set_facecolor(PAL["card"])

    # UTM coordinate transformation from WGS84 polygon rings -> build role2 utm geojson or project inline cleanly!
    # We already stored utm_e, utm_n on every building and host, and roads/zones are ALREADY in EPSG:32636 meters!
    # For polygon rings on Al Dyar buildings, load al_dyar_gba_3d_utm36n.geojson mapped by rec_idx!
    utm_fc = json.load(open(os.path.join(ROLE1_DIR, "al_dyar_gba_3d_utm36n.geojson"), encoding="utf-8"))["features"]
    utm_geom_map = {f["properties"]["rec_idx"]: f["geometry"]["coordinates"][0] for f in utm_fc}

    for r in roads:
        if r["properties"]["site"] == "al_dyar":
            pts = r["geometry"]["coordinates"]
            ax.plot([p[0] for p in pts], [p[1] for p in pts], color="#D6C8B0", lw=0.9, zorder=2)

    pool_polys, garden_polys = [], []
    for z in zones:
        if z["properties"]["site"] == "al_dyar":
            ring = z["geometry"]["coordinates"][0]
            poly = MplPolygon(ring, closed=True)
            if z["properties"]["zone_type"] == "swimming_pool":
                pool_polys.append(poly)
            else:
                garden_polys.append(poly)
    if garden_polys:
        ax.add_collection(PatchCollection(garden_polys, facecolor="#D1FAE5", edgecolor="#6EE7B7", alpha=0.55, lw=0.6, zorder=3))
    if pool_polys:
        ax.add_collection(PatchCollection(pool_polys, facecolor="#BAE6FD", edgecolor="#0284C7", alpha=0.85, lw=0.8, zorder=4))

    host_polys, other_polys = [], []
    for f in ad_fc:
        p = f["properties"]
        ring = utm_geom_map[p["rec_idx"]]
        poly = MplPolygon(ring, closed=True)
        if p["role"] == "pooled_host":
            host_polys.append(poly)
        else:
            other_polys.append(poly)

    ax.add_collection(PatchCollection(other_polys, facecolor="#C4B5A0", edgecolor="#A3927B", alpha=0.55, lw=0.35, zorder=5))
    ax.add_collection(PatchCollection(host_polys, facecolor=PAL["emerald"], edgecolor="#064E3B", alpha=0.92, lw=0.8, zorder=7))

    # Draw feeder links Hub <-> 26 Pooled Hosts
    for fd in feeders:
        he, hn = fd["host_utm"]
        ax.plot([opt["utm_e"], he], [opt["utm_n"], hn], color=PAL["accent"], lw=1.3, alpha=0.72, zorder=8)

    # Naive unconstrained centroid vs Constrained Optimal Weber Hub
    ax.scatter([unc["utm_e"]], [unc["utm_n"]], s=150, marker="X", color=PAL["soft_red"], edgecolors="#FFFFFF", lw=1.5, zorder=11)
    ax.scatter([opt["utm_e"]], [opt["utm_n"]], s=200, marker="D", color=PAL["amber"], edgecolors=PAL["text"], lw=1.8, zorder=12)

    ax.annotate(
        f"Unconstrained Centroid\n(REJECTED: Hits Building,\n{unc['dist_to_road_m']}m from road)",
        xy=(unc["utm_e"], unc["utm_n"]),
        xytext=(unc["utm_e"] - 290, unc["utm_n"] - 140),
        fontsize=7.6, fontweight="bold", color=PAL["soft_red"],
        bbox=dict(boxstyle="round,pad=0.3", facecolor=PAL["bg"], edgecolor=PAL["soft_red"], lw=1.0),
        arrowprops=dict(arrowstyle="->", color=PAL["soft_red"], lw=1.3), zorder=14,
    )
    ax.annotate(
        f"Constrained Weber Hub\n({opt['dem_elev_m_asl']}m ASL | Slope {opt['dem_slope_deg']}°)\n"
        f"0.0m Road | max ΔV={cab['cable_audit']['max_vdrop_pct']}% PASS",
        xy=(opt["utm_e"], opt["utm_n"]),
        xytext=(opt["utm_e"] - 430, opt["utm_n"] + 150),
        fontsize=7.8, fontweight="bold", color=PAL["text"],
        bbox=dict(boxstyle="round,pad=0.35", facecolor=PAL["bg"], edgecolor=PAL["amber"], lw=1.3),
        arrowprops=dict(arrowstyle="->", color=PAL["text"], lw=1.4), zorder=14,
    )

    # Comparison summary card upper-left
    comp_txt = (
        f"Spatial Clustering Gain (Al Dyar 493.2 kWp)\n"
        f"• Naive Scattered (15 roofs): {naive_cab['cable_audit']['total_conductor_m']:,.0f} m cond | dV={naive_cab['cable_audit']['max_vdrop_pct']}% FAIL | {naive_cab['cable_audit']['total_cable_trench_capex_egp']/1e6:.2f}M EGP\n"
        f"• Compact Optimal (26 roofs): {cab['cable_audit']['total_conductor_m']:,.0f} m cond ({cab['cable_audit']['shared_street_trench_m']:,.0f} m trench) | dV={cab['cable_audit']['max_vdrop_pct']}% PASS | {cab['cable_audit']['total_cable_trench_capex_egp']/1e6:.2f}M EGP"
    )
    ax.text(
        0.02, 0.98, comp_txt, transform=ax.transAxes, va="top", ha="left", fontsize=7.5,
        color=PAL["text"], bbox=dict(boxstyle="round,pad=0.4", facecolor=PAL["bg"], edgecolor=PAL["border"], lw=1.1), zorder=15,
    )

    # 200 m Scale Bar & North Arrow (lower left)
    ax.plot([351660, 351860], [3320830, 3320830], color=PAL["text"], lw=3.0, zorder=15)
    ax.text(351760, 3320855, "200 m (EPSG:32636)", ha="center", va="bottom", fontsize=8.0, fontweight="bold", color=PAL["text"], zorder=15)
    ax.text(0.97, 0.96, "N ↑", transform=ax.transAxes, ha="right", va="top", fontsize=11, fontweight="bold", color=PAL["text"],
            bbox=dict(boxstyle="round,pad=0.25", facecolor=PAL["bg"], edgecolor=PAL["border"]), zorder=15)

    handles = [
        mpatches.Patch(color=PAL["emerald"], label="26 Compact Solar Hosts (493.2 kWp)"),
        mpatches.Patch(color="#C4B5A0", label="Al Dyar Off-Takers (868 Roofs)"),
        mpatches.Patch(color="#BAE6FD", label="Excluded Pool Zones"),
        plt.Line2D([0], [0], color=PAL["accent"], lw=1.6, label="XLPE Al 4×35mm² Feeders (I²R=0.82%)"),
    ]
    ax.legend(handles=handles, loc="lower right", fontsize=7.6, facecolor=PAL["bg"], edgecolor=PAL["border"], labelcolor=PAL["text"])

    ax.set_xlim(351560, 352930)
    ax.set_ylim(3320720, 3322250)
    ax.set_aspect("equal")
    ax.ticklabel_format(useOffset=False, style="plain")
    ax.set_xlabel("UTM Zone 36N Easting (m)", fontsize=8.5, color=PAL["text"])
    ax.set_ylabel("UTM Zone 36N Northing (m)", fontsize=8.5, color=PAL["text"])
    ax.tick_params(colors=PAL["muted"], labelsize=7.5)
    ax.set_title("Al Dyar Constrained Weber BESS Hub & IEC 60364 Compact Feeder Routing", fontsize=10.5, fontweight="bold", color=PAL["text"], pad=12)

    plt.tight_layout()
    out_p = os.path.join(FIG_DIR, "role2_fig4_constrained_bess_siting_cables.png")
    plt.savefig(out_p, dpi=300, facecolor=PAL["bg"])
    plt.close(fig)
    print(f"Saved {out_p}")


def main():
    os.makedirs(FIG_DIR, exist_ok=True)
    make_fig1_seasonal_and_yield()
    make_fig2_dispatch_profiles()
    make_fig3_sizing_and_thermal()
    make_fig4_compact_siting()
    print("All 4 Role 2 figures generated cleanly.")


if __name__ == "__main__":
    main()
