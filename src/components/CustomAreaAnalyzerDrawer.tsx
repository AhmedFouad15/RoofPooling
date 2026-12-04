import React from 'react';
import { CircleDot, Download, MousePointerClick, Pentagon, Trash2, X, Zap } from 'lucide-react';
import type { AnalysisConfig, CustomSiteAnalysis, SelectionToolMode } from '../types/geospatial';
import { exportCsv, exportJson } from '../utils/spatialAnalysis';

interface CustomAreaAnalyzerDrawerProps {
  open: boolean;
  onClose: () => void;
  selectionMode: SelectionToolMode;
  onChangeSelectionMode: (mode: SelectionToolMode) => void;
  radiusMeters: number;
  onChangeRadiusMeters: (r: number) => void;
  polygonVertexCount: number;
  polygonClosed: boolean;
  onClosePolygon: () => void;
  onClearSelection: () => void;
  onAutoSelectTop500Kw: () => void;
  config: AnalysisConfig;
  onChangeConfig: (next: AnalysisConfig) => void;
  analysis: CustomSiteAnalysis;
  onboardingSummary?: {
    numProperties: number;
    annualDemandKwh: number;
    estimatedCoveragePct: number;
  };
}

export const CustomAreaAnalyzerDrawer: React.FC<CustomAreaAnalyzerDrawerProps> = ({
  open,
  onClose,
  selectionMode,
  onChangeSelectionMode,
  radiusMeters,
  onChangeRadiusMeters,
  polygonVertexCount,
  polygonClosed,
  onClosePolygon,
  onClearSelection,
  onAutoSelectTop500Kw,
  config,
  onChangeConfig,
  analysis,
  onboardingSummary,
}) => {
  if (!open) return null;

  const handleExportCsv = () => {
    if (analysis.selectedHosts.length === 0) return;
    exportCsv(
      'roof_pooling_custom_site_hosts.csv',
      ['building_id', 'gba_id', 'area_m2', 'usable_m2', 'height_m', 'solar_score', 'shading_pct', 'kwp', 'annual_kwh'],
      analysis.selectedHosts.map((f) => [
        f.properties.id,
        f.properties.gba_id || '',
        f.properties.area_m2,
        f.properties.usable_m2,
        f.properties.height_m,
        f.properties.solar_score,
        f.properties.shading_loss_pct,
        f.properties.kwp_potential,
        f.properties.annual_kwh_potential,
      ])
    );
  };

  const handleExportJson = () => {
    exportJson('roof_pooling_site_audit.json', {
      summary: {
        total_buildings: analysis.totalBuildings,
        selected_hosts: analysis.selectedHosts.length,
        off_takers: analysis.offTakers.length,
        shaded_excluded: analysis.shadedExcluded.length,
        total_solar_kwp: Number(analysis.totalSolarKwp.toFixed(1)),
        annual_yield_kwh: Math.round(analysis.annualYieldKwh),
        recommended_bess_kwh: analysis.recommendedBessKwh,
        bess_hub_lon_lat: analysis.bessHub,
        bess_hub_on_street: Boolean(analysis.bessHubOnStreet),
        bess_hub_clearance_m: Number((analysis.bessHubClearanceM ?? 0).toFixed(2)),
        total_conductor_m: Number(analysis.totalConductorM.toFixed(1)),
        shared_trench_m: Number(analysis.sharedTrenchM.toFixed(1)),
        estimated_max_vdrop_pct: Number(analysis.estimatedMaxVdropPct.toFixed(2)),
        iec_compliant: analysis.iecCompliant,
        total_capex_egp: analysis.totalCapexEgp,
        total_capex_usd: analysis.totalCapexUsd,
        eaas_irr_pct: Number(analysis.irrPct.toFixed(2)),
        payback_yrs: Number(analysis.paybackYrs.toFixed(2)),
        co2_tons_yr: Number(analysis.co2TonsYr.toFixed(1)),
        law87_exempt: analysis.law87Exempt,
      },
      filter_config: config,
      onboarding_summary: onboardingSummary ?? null,
      host_ids: analysis.selectedHosts.map((f) => f.properties.id),
    });
  };

  return (
    <div className="fixed top-[80px] left-4 z-20 flex max-h-[calc(100vh-100px)] w-[345px] flex-col rounded-xl border border-emerald-500/35 bg-[#0F1724]/94 shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
            Solar EPC · Full-Database Spatial Analyzer
          </div>
          <div className="text-xs font-bold text-white">Select Any Place &amp; Analyze Live</div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Area Analyzer"
          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs">
        {/* Mode Selector */}
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'radius' as const, label: 'Radius', icon: CircleDot },
            { id: 'polygon' as const, label: 'Polygon', icon: Pentagon },
            { id: 'multipick' as const, label: 'Pick Roofs', icon: MousePointerClick },
          ].map((m) => {
            const Icon = m.icon;
            const active = selectionMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeSelectionMode(m.id)}
                className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/20 text-white'
                    : 'border-slate-700 bg-slate-900/75 text-slate-300 hover:border-emerald-500/40'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* One-Click Top-N < 500 kW Law 87/2015 Exempt Auto-Select */}
        <button
          type="button"
          onClick={onAutoSelectTop500Kw}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/14 py-1.5 text-[11px] font-semibold text-emerald-200 transition-colors hover:border-emerald-400 hover:bg-emerald-500/22 hover:text-white cursor-pointer"
        >
          <Zap className="h-3.5 w-3.5 text-emerald-400" />
          <span>Auto-Select Top-N Compact Pool (&lt; 500 kW)</span>
        </button>

        {/* Mode Instructions & Controls */}
        {selectionMode === 'radius' && (
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300">Click anywhere on the 3D map</span>
              <span className="font-mono font-bold text-emerald-400">{radiusMeters} m</span>
            </div>
            <input
              type="range"
              min={60}
              max={450}
              step={10}
              value={radiusMeters}
              onChange={(e) => onChangeRadiusMeters(Number(e.target.value))}
              className="rp-slider mt-2 w-full"
            />
          </div>
        )}

        {selectionMode === 'polygon' && (
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 space-y-2">
            <div className="text-[11px] text-slate-300">
              Click map to drop boundary vertices ({polygonVertexCount} pts).
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={polygonVertexCount < 3 || polygonClosed}
                onClick={onClosePolygon}
                className="flex-1 rounded-md bg-emerald-600 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                {polygonClosed ? 'Polygon Active' : 'Close & Analyze'}
              </button>
              <button
                type="button"
                onClick={onClearSelection}
                className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
        )}

        {selectionMode === 'multipick' && (
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 text-[11px] text-slate-300">
            Click individual 3D rooftops on the map (or run Top-N Auto-Select above) to tune your custom solar pool.
          </div>
        )}

        {/* Engineering Quick-Filter Sliders */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
          <div className="flex items-center justify-between text-[10.5px]">
            <span className="text-slate-400">Min Solar Score Filter</span>
            <span className="font-mono text-emerald-300">&gt;= {config.minSolarScore}/100</span>
          </div>
          <input
            type="range"
            min={55}
            max={90}
            step={1}
            value={config.minSolarScore}
            onChange={(e) => onChangeConfig({ ...config, minSolarScore: Number(e.target.value) })}
            className="rp-slider w-full"
          />

          <div className="flex items-center justify-between text-[10.5px] pt-1">
            <span className="text-slate-400">Max Shading Loss</span>
            <span className="font-mono text-emerald-300">&lt;= {config.maxShadingPct}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={30}
            step={1}
            value={config.maxShadingPct}
            onChange={(e) => onChangeConfig({ ...config, maxShadingPct: Number(e.target.value) })}
            className="rp-slider w-full"
          />

          <div className="flex items-center justify-between text-[10.5px] pt-1">
            <span className="text-slate-400">Min Usable Roof Area</span>
            <span className="font-mono text-emerald-300">&gt;= {config.minUsableAreaM2} m²</span>
          </div>
          <input
            type="range"
            min={20}
            max={250}
            step={10}
            value={config.minUsableAreaM2}
            onChange={(e) => onChangeConfig({ ...config, minUsableAreaM2: Number(e.target.value) })}
            className="rp-slider w-full"
          />

          <div className="flex items-center justify-between text-[10.5px] pt-1">
            <span className="text-slate-400">Shared LFP BESS Ratio</span>
            <span className="font-mono text-amber-300">{config.bessRatioKwhPerKwp.toFixed(1)} kWh/kWp</span>
          </div>
          <input
            type="range"
            min={0}
            max={1.5}
            step={0.1}
            value={config.bessRatioKwhPerKwp}
            onChange={(e) =>
              onChangeConfig({ ...config, bessRatioKwhPerKwp: Number(e.target.value) })
            }
            className="rp-slider rp-slider-amber w-full"
          />

          <label className="flex items-center justify-between pt-1 text-[11px] text-slate-300 cursor-pointer">
            <span>Cap pool &lt; 500 kW (Law 87/2015)</span>
            <input
              type="checkbox"
              checked={config.capAt500Kw}
              onChange={(e) => onChangeConfig({ ...config, capAt500Kw: e.target.checked })}
              className="h-3.5 w-3.5 accent-emerald-500 cursor-pointer"
            />
          </label>
        </div>

        {/* Live Analysis Results */}
        {analysis.totalBuildings > 0 ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <div className="rounded border border-slate-700/70 bg-slate-900/75 px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-slate-400">Hosts / Captured</div>
                <div className="font-mono tabular-nums font-bold text-emerald-400">
                  {analysis.selectedHosts.length} / {analysis.totalBuildings}
                </div>
              </div>
              <div className="rounded border border-slate-700/70 bg-slate-900/75 px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-slate-400">Pooled PV / BESS</div>
                <div className="font-mono tabular-nums font-bold text-white">
                  {analysis.totalSolarKwp.toFixed(1)} kWp / {analysis.recommendedBessKwh} kWh
                </div>
              </div>
              <div className="rounded border border-slate-700/70 bg-slate-900/75 px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-slate-400">Est. CAPEX</div>
                <div className="font-mono tabular-nums font-bold text-white">
                  {(analysis.totalCapexEgp / 1e6).toFixed(2)}M EGP
                </div>
              </div>
              <div className="rounded border border-slate-700/70 bg-slate-900/75 px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-slate-400">EaaS IRR / Payback</div>
                <div className="font-mono tabular-nums font-bold text-emerald-300">
                  {analysis.irrPct.toFixed(1)}% · {analysis.paybackYrs.toFixed(1)} yrs
                </div>
              </div>
              <div className="rounded border border-slate-700/70 bg-slate-900/75 px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-slate-400">IEC 60364 Max ΔV</div>
                <div
                  className={`font-mono tabular-nums font-bold ${
                    analysis.iecCompliant ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {analysis.estimatedMaxVdropPct.toFixed(2)}% ({analysis.iecCompliant ? 'PASS' : 'FAIL'})
                </div>
              </div>
              <div className="rounded border border-slate-700/70 bg-slate-900/75 px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-slate-400">CO2 Displaced</div>
                <div className="font-mono tabular-nums font-bold text-emerald-300">
                  {analysis.co2TonsYr.toFixed(1)} t/yr
                </div>
              </div>
            </div>

            {/* Live Street-Centerline BESS Hub Siting Verification Badge */}
            {analysis.bessHub && (
              <div
                className={`rounded border px-2.5 py-1.5 font-mono text-[10px] ${
                  analysis.bessHubOnStreet
                    ? 'border-cyan-500/40 bg-cyan-500/12 text-cyan-200'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                }`}
              >
                {analysis.bessHubOnStreet
                  ? `Street Centerline Verified · ${(analysis.bessHubClearanceM ?? 0).toFixed(1)} m clear of roofs`
                  : `Centroid Fallback · ${(analysis.bessHubClearanceM ?? 0).toFixed(1)} m clear of roofs`}
              </div>
            )}

            <div
              className={`rounded border px-2.5 py-1.5 text-[10.5px] ${
                analysis.law87Exempt
                  ? 'border-blue-500/35 bg-blue-500/10 text-blue-200'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              }`}
            >
              {analysis.regulatoryLabel}
            </div>

            <div className="flex gap-1.5 pt-1">
              <button
                type="button"
                onClick={handleExportCsv}
                className="flex flex-1 items-center justify-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="flex flex-1 items-center justify-center gap-1 rounded-md border border-slate-700 bg-slate-800/90 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>JSON</span>
              </button>
              <button
                type="button"
                onClick={onClearSelection}
                title="Clear custom selection"
                className="flex items-center justify-center rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-400 hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-700 bg-slate-900/40 p-3 text-center text-[11px] text-slate-400">
            Select a radius, draw a polygon, or pick roofs on the 3D map to run live Weber BESS
            siting, IEC voltage drop, and EaaS IRR analysis.
          </div>
        )}
      </div>
    </div>
  );
};
