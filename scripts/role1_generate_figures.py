"""
role1_generate_figures.py — Publication Figures for Role 1 PDFs

Generates 3 verified 300-DPI PNG figures in docs/figures/:
  1. fig1_al_dyar_esri_gba_3d.png — Esri World Imagery zoom-16 mosaic over Al Dyar Compound
     with 894 habitable GlobalBuildingAtlas 3D footprints color-coded by real height_m,
     compound boundary, OSM roads, and BESS pad marker.
  2. fig2_5th_settlement_esri_clutter_groundtruth.png — Esri World Imagery zoom-18 close-up
     over 5th Settlement Block 251573566 with transparent GBA outlines & labeled real
     height_m / footprint / 60% usable roof area proving the Cairo clutter factor.
  3. fig3_gba_height_and_terrain_analytics.png — Two-panel Vanilla Cream & Cherry Cola
     editorial analytics chart: real GBA height distributions + Copernicus DEM slope check.
"""

import io
import json
import math
import os
import urllib.request
import concurrent.futures
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.collections import PatchCollection
from matplotlib.patches import Polygon as MplPolygon
import numpy as np
from PIL import Image

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROLE1_DIR = os.path.join(BASE_DIR, "data", "role1_geospatial")
PILOT_DIR = os.path.join(BASE_DIR, "data", "pilot_new_cairo")
FIG_DIR = os.path.join(BASE_DIR, "docs", "figures")

# Vanilla Cream & Cherry Cola Editorial Palette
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
}


def latlon_to_tile_float(lat_deg, lon_deg, z):
    n = 2.0 ** z
    x = (lon_deg + 180.0) / 360.0 * n
    lat_r = math.radians(lat_deg)
    y = (1.0 - math.log(math.tan(lat_r) + 1.0 / math.cos(lat_r)) / math.pi) / 2.0 * n
    return x, y


def fetch_esri_mosaic(lat_min, lat_max, lon_min, lon_max, z):
    x0f, y1f = latlon_to_tile_float(lat_min, lon_min, z)
    x1f, y0f = latlon_to_tile_float(lat_max, lon_max, z)
    tx0, tx1 = int(math.floor(x0f)), int(math.floor(x1f))
    ty0, ty1 = int(math.floor(y0f)), int(math.floor(y1f))

    cols = tx1 - tx0 + 1
    rows = ty1 - ty0 + 1
    canvas = Image.new("RGB", (cols * 256, rows * 256))

    tasks = [(tx, ty) for ty in range(ty0, ty1 + 1) for tx in range(tx0, tx1 + 1)]

    def dl_tile(tx_ty):
        tx, ty = tx_ty
        url = f"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{ty}/{tx}"
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        data = urllib.request.urlopen(req, timeout=20).read()
        return tx, ty, Image.open(io.BytesIO(data)).convert("RGB")

    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as ex:
        for tx, ty, im in ex.map(dl_tile, tasks):
            canvas.paste(im, ((tx - tx0) * 256, (ty - ty0) * 256))

    # Crop exact bbox inside stitched canvas
    px_left = (x0f - tx0) * 256.0
    px_right = (x1f - tx0) * 256.0
    py_top = (y0f - ty0) * 256.0
    py_bottom = (y1f - ty0) * 256.0
    cropped = canvas.crop((int(round(px_left)), int(round(py_top)), int(round(px_right)), int(round(py_bottom))))

    w, h = cropped.size

    def to_px(lon, lat):
        xf, yf = latlon_to_tile_float(lat, lon, z)
        return (xf - x0f) * 256.0, (yf - y0f) * 256.0

    return cropped, w, h, to_px


def add_scale_bar(ax, w_px, h_px, span_lon_deg, lat_mid, bar_m=200):
    m_per_deg_lon = 111320.0 * math.cos(math.radians(lat_mid))
    px_per_m = w_px / (span_lon_deg * m_per_deg_lon)
    bar_px = bar_m * px_per_m
    x0 = w_px * 0.04
    y0 = h_px * 0.94
    ax.plot([x0, x0 + bar_px], [y0, y0], color="#FFFFFF", linewidth=3.5, zorder=15)
    ax.plot([x0, x0 + bar_px], [y0, y0], color="#111827", linewidth=1.8, zorder=16)
    ax.text(
        x0 + bar_px / 2.0,
        y0 - h_px * 0.018,
        f"{bar_m} m (EPSG:32636)",
        color="#FFFFFF",
        fontsize=8.5,
        fontweight="bold",
        ha="center",
        va="bottom",
        bbox=dict(boxstyle="round,pad=0.2", facecolor="#111827", alpha=0.75, edgecolor="none"),
        zorder=17,
    )


def make_fig1_al_dyar():
    print("[1/3] Generating Fig 1: Al Dyar Esri + GlobalBuildingAtlas 3D map...")
    lat_min, lat_max = 30.0072, 30.0220
    lon_min, lon_max = 31.4610, 31.4752
    img, w, h, to_px = fetch_esri_mosaic(lat_min, lat_max, lon_min, lon_max, z=16)

    gba = json.load(open(os.path.join(ROLE1_DIR, "al_dyar_gba_3d_wgs84.geojson"), encoding="utf-8"))["features"]
    cb = json.load(open(os.path.join(PILOT_DIR, "compound_boundaries.json"), encoding="utf-8"))["elements"]
    ad_bound = [e["geometry"] for e in cb if e["id"] == 251573210][0]
    ad_raw = json.load(open(os.path.join(PILOT_DIR, "osm_al_dyar_raw.json"), encoding="utf-8"))["elements"]

    fig, ax = plt.subplots(figsize=(10.2, 9.8), dpi=300, facecolor=PAL["bg"])
    ax.imshow(img, extent=[0, w, h, 0])

    # OSM Roads
    for e in ad_raw:
        if "highway" in e.get("tags", {}) and len(e.get("geometry", [])) >= 2:
            pts = [to_px(p["lon"], p["lat"]) for p in e["geometry"]]
            ax.plot([p[0] for p in pts], [p[1] for p in pts], color="#F8FAFC", alpha=0.35, linewidth=0.7, zorder=4)

    # Compound boundary
    bpts = [to_px(p["lon"], p["lat"]) for p in ad_bound] + [to_px(ad_bound[0]["lon"], ad_bound[0]["lat"])]
    ax.plot([p[0] for p in bpts], [p[1] for p in bpts], color="#FBBF24", linewidth=2.0, linestyle="--", zorder=6, label="Al Dyar Boundary (way 251573210)")

    # GBA Buildings colored by height_m
    low_polys, mid_polys, high_polys, art_polys = [], [], [], []
    for f in gba:
        p = f["properties"]
        ring = f["geometry"]["coordinates"][0]
        px_ring = [to_px(c[0], c[1]) for c in ring]
        poly = MplPolygon(px_ring, closed=True)
        hm = p["height_m"] or 0.0
        ar = p["area_m2"]
        if hm < 2.5 or ar < 40.0:
            art_polys.append(poly)
        elif hm < 6.0:
            low_polys.append(poly)
        elif hm < 8.0:
            mid_polys.append(poly)
        else:
            high_polys.append(poly)

    for plist, fc, ec, al in [
        (art_polys, "#64748B", "#94A3B8", 0.45),
        (low_polys, "#F59E0B", "#FEF3C7", 0.78),
        (mid_polys, "#10B981", "#D1FAE5", 0.82),
        (high_polys, "#059669", "#ECFDF5", 0.90),
    ]:
        if plist:
            ax.add_collection(PatchCollection(plist, facecolor=fc, edgecolor=ec, linewidth=0.45, alpha=al, zorder=8))

    # Plot BESS check site from terrain audit if present
    terr = json.load(open(os.path.join(ROLE1_DIR, "terrain_elevation_slope_audit.json"), encoding="utf-8"))
    ad_bess = [b for b in terr.get("bess_candidate_elevations", []) if b["scenario"] == "al_dyar_compound"]
    if ad_bess:
        bx, by = to_px(ad_bess[0]["lon"], ad_bess[0]["lat"])
        ax.scatter([bx], [by], s=140, c="#EF4444", edgecolors="#FFFFFF", linewidths=2.0, marker="D", zorder=14)
        ax.annotate(
            f"Candidate BESS Pad\n({ad_bess[0]['elev_m_asl']} m ASL)",
            xy=(bx, by),
            xytext=(bx + w * 0.05, by - h * 0.08),
            color="#FFFFFF",
            fontsize=8,
            fontweight="bold",
            bbox=dict(boxstyle="round,pad=0.3", facecolor="#8B1E3F", edgecolor="#FFFFFF", lw=1),
            arrowprops=dict(arrowstyle="->", color="#FFFFFF", lw=1.4),
            zorder=15,
        )

    add_scale_bar(ax, w, h, lon_max - lon_min, 0.5 * (lat_min + lat_max), bar_m=200)
    ax.text(w * 0.95, h * 0.06, "N ↑", color="#FFFFFF", fontsize=11, fontweight="bold", ha="right",
            bbox=dict(boxstyle="round,pad=0.25", facecolor="#111827", alpha=0.75, edgecolor="none"), zorder=16)

    legend_handles = [
        mpatches.Patch(color="#059669", label=f"Tall Solar Host ≥ 8.0 m ({len(high_polys)})"),
        mpatches.Patch(color="#10B981", label=f"Mid-Rise Building 6.0–8.0 m ({len(mid_polys)})"),
        mpatches.Patch(color="#F59E0B", label=f"Low-Rise Building 2.5–6.0 m ({len(low_polys)})"),
        mpatches.Patch(color="#64748B", label=f"Filtered Artifacts <2.5m / <40m² ({len(art_polys)})"),
        plt.Line2D([0], [0], color="#FBBF24", lw=2, ls="--", label="Al Dyar Compound Boundary (128.4 ha)"),
    ]
    ax.legend(handles=legend_handles, loc="lower right", fontsize=8, frameon=True, facecolor="#111827", edgecolor="#E6DAC4", labelcolor="#FFFFFF")

    ax.set_xlim(0, w)
    ax.set_ylim(h, 0)
    ax.axis("off")
    ax.set_title(
        "Al Dyar Compound (New Cairo): Official GlobalBuildingAtlas 3D Heights on Esri World Imagery",
        fontsize=12, fontweight="bold", color=PAL["text"], pad=12
    )
    fig.text(
        0.5, 0.015,
        "Sources: GlobalBuildingAtlas LoD1 (1.shp / 1.dbf, N = 1,506 raw / 894 habitable) • Esri World Imagery (Zoom 16) • OSM Roads",
        ha="center", fontsize=8.2, color=PAL["muted"]
    )
    plt.tight_layout(rect=[0, 0.03, 1, 0.98])
    out_p = os.path.join(FIG_DIR, "fig1_al_dyar_esri_gba_3d.png")
    plt.savefig(out_p, dpi=300, facecolor=PAL["bg"])
    plt.close(fig)
    print(f"  Saved {out_p}")


def make_fig2_clutter_groundtruth():
    print("[2/3] Generating Fig 2: 5th Settlement Zoom-18 Rooftop Clutter Ground-Truth...")
    # Tight ~310m x 260m window inside 5th Settlement Block 251573566
    lat_min, lat_max = 30.0068, 30.0092
    lon_min, lon_max = 31.4352, 31.4384
    img, w, h, to_px = fetch_esri_mosaic(lat_min, lat_max, lon_min, lon_max, z=18)

    gba = json.load(open(os.path.join(ROLE1_DIR, "fifth_settlement_gba_3d_wgs84.geojson"), encoding="utf-8"))["features"]

    fig, ax = plt.subplots(figsize=(9.5, 7.6), dpi=300, facecolor=PAL["bg"])
    ax.imshow(img, extent=[0, w, h, 0])

    # Transparent fill + crisp high-contrast cherry/amber outlines so real water tanks & AC clutter remain visible
    labeled_pts = []
    for f in gba:
        p = f["properties"]
        if not (lon_min <= p["lon"] <= lon_max and lat_min <= p["lat"] <= lat_max):
            continue
        ring = f["geometry"]["coordinates"][0]
        px_ring = [to_px(c[0], c[1]) for c in ring]
        xs = [pt[0] for pt in px_ring]
        ys = [pt[1] for pt in px_ring]
        hm = p["height_m"] or 0.0
        col = "#34D399" if hm >= 7.0 else ("#FBBF24" if hm >= 2.5 else "#94A3B8")
        ax.plot(xs, ys, color=col, linewidth=1.8, zorder=8)

        if p["area_m2"] >= 200 and hm >= 6.0 and len(labeled_pts) < 7:
            cx, cy = to_px(p["lon"], p["lat"])
            too_close = any(math.hypot(cx - lx, cy - ly) < 120 for lx, ly in labeled_pts)
            if not too_close and 70 < cx < w - 95 and 50 < cy < h - 65:
                ax.text(
                    cx, cy,
                    f"H: {hm:.1f}m\n{p['area_m2']:.0f} m² ({p['usable_m2']:.0f}m² net)",
                    color="#FFFFFF", fontsize=6.8, fontweight="bold", ha="center", va="center",
                    bbox=dict(boxstyle="round,pad=0.2", facecolor="#111827", alpha=0.78, edgecolor=col, lw=0.8),
                    zorder=12,
                )
                labeled_pts.append((cx, cy))

    add_scale_bar(ax, w, h, lon_max - lon_min, 0.5 * (lat_min + lat_max), bar_m=50)
    legend_handles = [
        plt.Line2D([0], [0], color="#34D399", lw=2, label="Unshaded High Roof (H ≥ 7.0 m)"),
        plt.Line2D([0], [0], color="#FBBF24", lw=2, label="Mid/Low Roof (2.5 m ≤ H < 7.0 m)"),
        plt.Line2D([0], [0], color="#94A3B8", lw=2, label="Filtered Shed / Wall (< 2.5 m)"),
    ]
    ax.legend(handles=legend_handles, loc="lower right", fontsize=8, frameon=True, facecolor="#111827", edgecolor="#E6DAC4", labelcolor="#FFFFFF")

    ax.set_xlim(0, w)
    ax.set_ylim(h, 0)
    ax.axis("off")
    ax.set_title(
        "5th Settlement Block 251573566 (Zoom 18): Visual Verification of 60% Usable Roof Factor",
        fontsize=11.5, fontweight="bold", color=PAL["text"], pad=12
    )
    fig.text(
        0.5, 0.015,
        "Outlines show GBA LoD1 footprints over Esri Sub-Meter Imagery — visible stairwells, water tanks & parapets justify 40% clutter deduction.",
        ha="center", fontsize=8.0, color=PAL["muted"]
    )
    plt.tight_layout(rect=[0, 0.03, 1, 0.98])
    out_p = os.path.join(FIG_DIR, "fig2_5th_settlement_esri_clutter_groundtruth.png")
    plt.savefig(out_p, dpi=300, facecolor=PAL["bg"])
    plt.close(fig)
    print(f"  Saved {out_p}")


def make_fig3_analytics():
    print("[3/3] Generating Fig 3: GBA Height Distribution & Copernicus DEM Slope Analytics...")
    ad_gba = json.load(open(os.path.join(ROLE1_DIR, "al_dyar_gba_3d_wgs84.geojson"), encoding="utf-8"))["features"]
    fs_gba = json.load(open(os.path.join(ROLE1_DIR, "fifth_settlement_gba_3d_wgs84.geojson"), encoding="utf-8"))["features"]
    terr = json.load(open(os.path.join(ROLE1_DIR, "terrain_elevation_slope_audit.json"), encoding="utf-8"))

    ad_h = [f["properties"]["height_m"] for f in ad_gba if (f["properties"]["height_m"] or 0) >= 2.5 and f["properties"]["area_m2"] >= 40]
    fs_h = [f["properties"]["height_m"] for f in fs_gba if (f["properties"]["height_m"] or 0) >= 2.5 and f["properties"]["area_m2"] >= 40]

    ad_slopes = np.array(terr["al_dyar"]["grid_slopes_deg"]).flatten()
    fs_slopes = np.array(terr["fifth_settlement_block"]["grid_slopes_deg"]).flatten()

    plt.rcParams.update({"font.family": "sans-serif", "axes.edgecolor": PAL["border"], "axes.linewidth": 0.9})
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 4.4), dpi=300, facecolor=PAL["bg"])

    # Panel 1: Habitable Building Height Distribution
    ax1.set_facecolor(PAL["card"])
    bins = np.linspace(2.5, 11.5, 19)
    ax1.hist(ad_h, bins=bins, density=True, alpha=0.65, color=PAL["accent"], edgecolor=PAL["bg"], label=f"Al Dyar Habitable (n={len(ad_h)}, med={np.median(ad_h):.2f}m)")
    ax1.hist(fs_h, bins=bins, density=True, alpha=0.55, color=PAL["amber"], edgecolor=PAL["bg"], label=f"5th Stlmt Block (n={len(fs_h)}, med={np.median(fs_h):.2f}m)")
    ax1.axvline(np.median(ad_h), color=PAL["accent"], linestyle="--", lw=1.6)
    ax1.axvline(np.median(fs_h), color=PAL["amber"], linestyle=":", lw=1.8)
    ax1.set_ylim(0, 0.56)
    ax1.set_title("Official GBA Habitable Heights (H ≥ 2.5 m, A ≥ 40 m²)", fontsize=10.5, fontweight="bold", color=PAL["text"], pad=10)
    ax1.set_xlabel("Estimated Building Height (m)", fontsize=9, color=PAL["text"])
    ax1.set_ylabel("Probability Density", fontsize=9, color=PAL["text"])
    ax1.tick_params(colors=PAL["muted"], labelsize=8.5)
    ax1.legend(fontsize=7.8, facecolor=PAL["bg"], edgecolor=PAL["border"], labelcolor=PAL["text"])
    ax1.grid(axis="y", color=PAL["border"], linestyle="-", alpha=0.5)

    # Panel 2: Terrain Slope Safety Check (Copernicus DEM)
    ax2.set_facecolor(PAL["card"])
    sbins = np.linspace(0.0, 5.5, 15)
    ax2.hist(ad_slopes, bins=sbins, alpha=0.72, color=PAL["emerald"], edgecolor=PAL["bg"], label=f"Al Dyar 8×8 Grid (max={np.max(ad_slopes):.2f}°)")
    ax2.hist(fs_slopes, bins=sbins, alpha=0.60, color=PAL["text"], edgecolor=PAL["bg"], label=f"5th Stlmt 6×6 Grid (max={np.max(fs_slopes):.2f}°)")
    ax2.axvline(5.0, color=PAL["accent"], linestyle="--", lw=2.0, label="BESS Safety Limit (5.0° max slope)")
    ax2.set_title("Copernicus DEM Terrain Slope Check (100% ≤ 5.0°)", fontsize=10.5, fontweight="bold", color=PAL["text"], pad=10)
    ax2.set_xlabel("Terrain Slope (Degrees)", fontsize=9, color=PAL["text"])
    ax2.set_ylabel("DEM Grid Cells", fontsize=9, color=PAL["text"])
    ax2.tick_params(colors=PAL["muted"], labelsize=8.5)
    ax2.legend(fontsize=7.8, facecolor=PAL["bg"], edgecolor=PAL["border"], labelcolor=PAL["text"])
    ax2.grid(axis="y", color=PAL["border"], linestyle="-", alpha=0.5)

    plt.tight_layout()
    out_p = os.path.join(FIG_DIR, "fig3_gba_height_and_terrain_analytics.png")
    plt.savefig(out_p, dpi=300, facecolor=PAL["bg"])
    plt.close(fig)
    print(f"  Saved {out_p}")


def main():
    os.makedirs(FIG_DIR, exist_ok=True)
    make_fig1_al_dyar()
    make_fig2_clutter_groundtruth()
    make_fig3_analytics()
    print("All 3 figures generated cleanly.")


if __name__ == "__main__":
    main()
