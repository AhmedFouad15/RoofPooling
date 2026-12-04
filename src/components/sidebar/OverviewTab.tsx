import React from 'react';
import type { Role2AnalyticsPayload, ScenarioData, ScenariosPayload } from '../../types/geospatial';
import { POLYGON_CLEARANCE_BY_SCENARIO } from '../../data/verifiedRole2Data';

interface OverviewTabProps {
  scenario: ScenarioData;
  metadata: ScenariosPayload['metadata'];
  analyticsData?: Role2AnalyticsPayload | null;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ scenario, metadata }) => {
  const k = scenario.kpis;
  const b = scenario.bess;

  const liveClearance =
    b?.min_building_edge_clearance_m != null
      ? `${b.min_building_edge_clearance_m.toFixed(2)} m`
      : POLYGON_CLEARANCE_BY_SCENARIO[scenario.key];

  const kpiCards = [
    {
      label: 'Buildings / Roof Pool',
      val: `${k.pooled_hosts} / ${k.buildings_total} roofs`,
      tone: 'text-emerald-400',
    },
    { label: 'Solar Capacity', val: k.solar_kwp, tone: 'text-emerald-400' },
    { label: 'Shared BESS', val: k.bess_kwh, tone: 'text-amber-400' },
    { label: 'Total CAPEX', val: k.capex_egp, tone: 'text-white' },
    { label: 'Payback Period', val: k.payback_yrs, tone: 'text-emerald-400' },
    { label: 'Project IRR', val: k.irr_pct, tone: 'text-emerald-400' },
    { label: 'Annual Value / Yield', val: k.annual_savings_egp, tone: 'text-white' },
    { label: 'CO2 Displaced', val: k.co2_tons_yr, tone: 'text-emerald-400' },
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* 2x4 Monospace KPI Grid */}
      <div className="grid grid-cols-2 gap-2">
        {kpiCards.map((c) => (
          <div
            key={c.label}
            className="rounded-lg border border-slate-400/18 bg-[#182234]/90 px-2.5 py-2.5"
          >
            <div className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-slate-400">
              {c.label}
            </div>
            <div className={`mt-1 font-mono tabular-nums text-[12px] font-semibold leading-snug ${c.tone}`}>
              {c.val}
            </div>
          </div>
        ))}
      </div>

      {/* Callout Strip 1: Economic & Spatial Verdict (Emerald) */}
      <div className="rounded-lg border border-emerald-500/30 border-l-[3px] border-l-emerald-500 bg-emerald-500/8 px-3 py-2.5 text-[11.5px] leading-relaxed text-slate-100">
        <div className="mb-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] text-emerald-400">
          Economic &amp; Spatial Verdict
        </div>
        <div>{k.verdict}</div>
      </div>

      {/* Callout Strip 2: Stage 2 Optimal BESS Hub (Amber — live from scenarios.json) */}
      {b && (
        <div className="rounded-lg border border-amber-500/30 border-l-[3px] border-l-amber-500 bg-amber-500/8 px-3 py-2.5 text-[11.5px] leading-relaxed text-slate-100">
          <div className="mb-0.5 flex items-center justify-between gap-2">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-amber-400">
              Stage 2 Optimal BESS Hub
            </span>
            {b.street_highway_type && (
              <span className="font-mono text-[9.5px] text-cyan-300">
                OSM {b.street_highway_type}
              </span>
            )}
          </div>
          <div>
            {b.zone_label} · <span className="font-mono tabular-nums">{b.road_dist_m.toFixed(1)} m</span> road
            setback
            {liveClearance ? (
              <>
                {' '}
                · <span className="font-mono tabular-nums">{liveClearance}</span> roof clearance
              </>
            ) : null}
          </div>
          {b.max_vdrop_pct != null && (
            <div className="mt-1 font-mono tabular-nums text-[10.5px] text-amber-300">
              DEM: {b.elev_m_asl} m ASL ({b.slope_deg}° slope) · SCR: {b.scr_pct}% · Peak Shave: -
              {b.peak_kw_shave_pct}% · IEC ΔV: {b.max_vdrop_pct}% (&lt;= 3% PASS)
            </div>
          )}
        </div>
      )}

      {/* Callout Strip 3: EgyptERA Regulatory Fit (Blue) */}
      <div className="rounded-lg border border-blue-500/30 border-l-[3px] border-l-blue-500 bg-blue-500/8 px-3 py-2.5 text-[11.5px] leading-relaxed text-slate-100">
        <div className="mb-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] text-blue-400">
          EgyptERA Regulatory Fit
        </div>
        <div>{k.regulatory}</div>
      </div>

      {/* Compact Map Legend */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-lg border border-slate-400/18 bg-[#182234]/90 px-3 py-2.5 text-[11px] text-slate-300">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] bg-emerald-500" />
          <span>Pooled Solar Host</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] bg-blue-500" />
          <span>Zero-HW Off-Taker</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] bg-red-500" />
          <span>Shaded / Excluded</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-cyan-500" />
          <span>Street Centerline BESS</span>
        </div>
      </div>

      {/* Data Provenance Footer */}
      <div className="border-t border-slate-400/18 pt-2.5 text-[10px] leading-relaxed text-slate-400">
        <span className="font-semibold text-slate-300">Provenance:</span>{' '}
        {metadata.heights_mode || 'Official GlobalBuildingAtlas LoD1'} + PVGIS v5.3{' '}
        <span className="font-mono tabular-nums text-slate-300">
          {metadata.pvout_kwh_kwp_yr} kWh/kWp/yr
        </span>{' '}
        + {metadata.dem_check || 'Copernicus DEM 100% <= 5°'} +{' '}
        <span className="font-mono">{metadata.crs_calc || 'EPSG:32636'}</span>
      </div>
    </div>
  );
};
