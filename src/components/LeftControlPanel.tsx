import React from 'react';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Download,
  Home,
  LayoutGrid,
  Lock,
  Map as MapIcon,
  MousePointerClick,
  Pentagon,
  SlidersHorizontal,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  AnalysisConfig,
  BuildingFeature,
  CustomSiteAnalysis,
  OptimizationStrategyKey,
  SelectionToolMode,
  UserRole,
} from '../types/geospatial';
import { InfoTooltip } from './InfoTooltip';
import { STRATEGY_META, STRATEGY_ORDER } from '../utils/optimizationEngine';
import { exportCsv, exportJson } from '../utils/spatialAnalysis';

export interface ScaleItem {
  key: string;
  tier: string;
  title: string;
  subtitle: string;
  locked?: boolean;
}

interface LeftControlPanelProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeRole: UserRole;
  scales: ScaleItem[];
  activeScaleKey: string;
  onSelectScale: (key: string) => void;
  activeStrategy: OptimizationStrategyKey;
  onChangeStrategy: (strategy: OptimizationStrategyKey) => void;
  compoundRoleFilter: string;
  onChangeCompoundRoleFilter: (filter: string) => void;
  // Pool Creation & Selection Tools
  poolName: string;
  onChangePoolName: (name: string) => void;
  poolToolsOpen: boolean;
  onTogglePoolTools: () => void;
  selectionMode: SelectionToolMode;
  onChangeSelectionMode: (mode: SelectionToolMode) => void;
  radiusMeters: number;
  onChangeRadiusMeters: (r: number) => void;
  polygonVertexCount: number;
  polygonClosed: boolean;
  onClosePolygon: () => void;
  onClearSelection: () => void;
  onAutoSelectTop500Kw: () => void;
  capturedFeatures: BuildingFeature[];
  onRemoveCapturedBuilding: (id: number) => void;
  config: AnalysisConfig;
  onChangeConfig: (next: AnalysisConfig) => void;
  customAnalysis: CustomSiteAnalysis;
  onProceedToAnalysis: () => void;
  onboardingSummary?: {
    numProperties: number;
    annualDemandKwh: number;
    estimatedCoveragePct: number;
  };
}

const TIER_ICONS: Record<string, React.FC<{ className?: string }>> = {
  '1_house': Home,
  '3_houses': LayoutGrid,
  '10_cluster': LayoutGrid,
  al_dyar_compound: Building2,
  district_heatmap: MapIcon,
};

export const LeftControlPanel: React.FC<LeftControlPanelProps> = ({
  collapsed,
  onToggleCollapse,
  activeRole,
  scales,
  activeScaleKey,
  onSelectScale,
  activeStrategy,
  onChangeStrategy,
  compoundRoleFilter,
  onChangeCompoundRoleFilter,
  poolName,
  onChangePoolName,
  poolToolsOpen,
  onTogglePoolTools,
  selectionMode,
  onChangeSelectionMode,
  radiusMeters,
  onChangeRadiusMeters,
  polygonVertexCount,
  polygonClosed,
  onClosePolygon,
  onClearSelection,
  onAutoSelectTop500Kw,
  capturedFeatures,
  onRemoveCapturedBuilding,
  config,
  onChangeConfig,
  customAnalysis,
  onProceedToAnalysis,
  onboardingSummary,
}) => {
  const canCreatePool = activeRole === 'solar_company' || activeRole === 'developer';

  const handleExportCsv = () => {
    if (customAnalysis.selectedHosts.length === 0) return;
    exportCsv(
      `${(poolName || 'solpool_custom_pool').toLowerCase().replace(/\s+/g, '_')}_hosts.csv`,
      ['building_id', 'gba_id', 'area_m2', 'usable_m2', 'height_m', 'solar_score', 'shading_pct', 'kwp', 'annual_kwh'],
      customAnalysis.selectedHosts.map((f) => [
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
    exportJson('solpool_site_audit.json', {
      pool_name: poolName || 'Solpool Custom Pool',
      summary: {
        total_buildings: customAnalysis.totalBuildings,
        selected_hosts: customAnalysis.selectedHosts.length,
        off_takers: customAnalysis.offTakers.length,
        shaded_excluded: customAnalysis.shadedExcluded.length,
        total_solar_kwp: Number(customAnalysis.totalSolarKwp.toFixed(1)),
        annual_yield_kwh: Math.round(customAnalysis.annualYieldKwh),
        recommended_bess_kwh: customAnalysis.recommendedBessKwh,
        bess_hub_lon_lat: customAnalysis.bessHub,
        bess_hub_on_street: customAnalysis.bessHubOnStreet,
        bess_hub_clearance_m:
          customAnalysis.bessHubClearanceM != null
            ? Number(customAnalysis.bessHubClearanceM.toFixed(2))
            : null,
        total_conductor_m: Number(customAnalysis.totalConductorM.toFixed(1)),
        shared_trench_m: Number(customAnalysis.sharedTrenchM.toFixed(1)),
        estimated_max_vdrop_pct: Number(customAnalysis.estimatedMaxVdropPct.toFixed(2)),
        iec_compliant: customAnalysis.iecCompliant,
        total_capex_egp: customAnalysis.totalCapexEgp,
        total_capex_usd: customAnalysis.totalCapexUsd,
        eaas_irr_pct: Number(customAnalysis.irrPct.toFixed(2)),
        payback_yrs: Number(customAnalysis.paybackYrs.toFixed(2)),
        co2_tons_yr: Number(customAnalysis.co2TonsYr.toFixed(1)),
        law87_exempt: customAnalysis.law87Exempt,
      },
      filter_config: config,
      onboarding_summary: onboardingSummary ?? null,
      host_ids: customAnalysis.selectedHosts.map((f) => f.properties.id),
    });
  };

  return (
    <>
      {/* Floating reopen handle when collapsed */}
      {collapsed && (
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Open planning panel"
          aria-label="Open left planning panel"
          className="no-print absolute top-3 left-3 z-20 flex h-9 w-9 items-center justify-center rounded-lg border border-[#D8E2DC] bg-white/95 text-[#1E2925] shadow-sm hover:border-[#14532D]/40 hover:bg-[#ECF3EE] hover:text-[#14532D] cursor-pointer dark:border-[#293E35] dark:bg-[#101A16]/95 dark:text-[#DCE8E2] dark:hover:border-[#4ADE80]/40 dark:hover:bg-[#163324] dark:hover:text-[#4ADE80]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}

      {/* Collapsible Left Sidebar */}
      <aside
        aria-label="Project scale and pool selection"
        className={`no-print relative z-20 flex h-full shrink-0 flex-col border-r border-[#E2E8E5] bg-white transition-[width,opacity] duration-200 ease-out dark:border-[#1F3029] dark:bg-[#101A16] ${
          collapsed ? 'w-0 overflow-hidden border-r-0 opacity-0' : 'w-[280px] sm:w-[296px] opacity-100'
        }`}
      >
        {/* Subtle Edge Collapse Chevron */}
        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse left panel"
            aria-label="Collapse left panel"
            className="absolute top-3 -right-3.5 z-30 flex h-7 w-7 items-center justify-center rounded-full border border-[#D8E2DC] bg-white text-[#52645D] shadow-sm hover:border-[#14532D]/40 hover:text-[#14532D] cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#9EB3A9] dark:hover:border-[#4ADE80]/40 dark:hover:text-[#4ADE80]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        )}

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* 1. Planning Scale Selector */}
          <section>
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-xs font-semibold text-[#111C18] dark:text-[#EDF3F0]">
                Planning Scale
              </h2>
              <span className="text-[11px] text-[#64746E] dark:text-[#8DA398]">New Cairo</span>
            </div>

            <div className="mt-2.5 space-y-1.5">
              {scales.map((item) => {
                const Icon = TIER_ICONS[item.key] || Building2;
                const active = activeScaleKey === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={item.locked}
                    onClick={() => !item.locked && onSelectScale(item.key)}
                    title={
                      item.locked
                        ? 'Switch role workspace to access this scale'
                        : `${item.title} — ${item.subtitle}`
                    }
                    className={`flex w-full items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left ${
                      item.locked
                        ? 'border-[#EDF1EF] bg-[#FAFBFB] text-[#A0ADA8] cursor-not-allowed dark:border-[#182620] dark:bg-[#0D1612] dark:text-[#4E6359]'
                        : active
                        ? 'border-[#14532D] bg-[#ECF3EE]/80 text-[#111C18] cursor-pointer dark:border-[#22C55E]/55 dark:bg-[#132A1E] dark:text-[#EDF3F0]'
                        : 'border-[#E6ECE9] bg-white text-[#1E2925] hover:border-[#C5D4CC] hover:bg-[#F7F9F8] cursor-pointer dark:border-[#1F3029] dark:bg-[#121E19] dark:text-[#DCE8E2] dark:hover:border-[#2D453B] dark:hover:bg-[#172620]'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                        item.locked
                          ? 'bg-[#F1F5F3] text-[#A0ADA8] dark:bg-[#16231D] dark:text-[#4E6359]'
                          : active
                          ? 'bg-[#14532D] text-white dark:bg-[#22C55E] dark:text-[#04140A]'
                          : 'bg-[#F1F5F3] text-[#52645D] dark:bg-[#192922] dark:text-[#8DA398]'
                      }`}
                    >
                      {item.locked ? <Lock className="h-3 w-3" /> : <Icon className="h-3.5 w-3.5" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[12.5px] font-semibold leading-tight">
                          {item.title}
                        </span>
                        <span className="shrink-0 text-[10px] font-medium text-[#64746E] dark:text-[#8DA398]">
                          {item.tier}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#64746E] dark:text-[#8DA398]">
                        {item.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 1b. Multi-Objective Optimization Strategy Selector */}
          <section className="border-t border-[#E6ECE9] pt-4 dark:border-[#1F3029]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xs font-semibold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
                <span>Optimization Plan</span>
                <InfoTooltip term="optimizationStrategy" />
              </h2>
              <span className="truncate font-mono text-[10px] text-[#52645D] dark:text-[#8DA398]">
                {STRATEGY_META[activeStrategy].shortLabel}
              </span>
            </div>

            <div
              role="group"
              aria-label="Optimization strategy"
              className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-[#F1F5F3] p-1 dark:bg-[#182620]"
            >
              {STRATEGY_ORDER.map((strategyKey) => {
                const meta = STRATEGY_META[strategyKey];
                const active = activeStrategy === strategyKey;
                return (
                  <button
                    key={strategyKey}
                    type="button"
                    onClick={() => onChangeStrategy(strategyKey)}
                    title={`${meta.label} — ${meta.methodBadge}`}
                    className={`rounded-md px-1.5 py-1.5 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#14532D] font-semibold shadow-xs dark:bg-[#101A16] dark:text-[#4ADE80]'
                        : 'text-[#52645D] hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:text-[#EDF3F0]'
                    }`}
                  >
                    {meta.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-2.5 py-2 dark:border-[#1F3029] dark:bg-[#14211C]">
              <div className="font-mono text-[10px] font-medium text-[#14532D] dark:text-[#4ADE80]">
                {STRATEGY_META[activeStrategy].methodBadge}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
                {STRATEGY_META[activeStrategy].summary}
              </p>
            </div>
          </section>

          {/* HOA Role Filter (Compound Representative View) */}
          {activeRole === 'compound_rep' && (
            <section className="border-t border-[#E6ECE9] pt-4 dark:border-[#1F3029]">
              <h2 className="font-display text-xs font-semibold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
                <span>Filter Compound Roofs</span>
                <InfoTooltip term="offTaker" />
              </h2>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {[
                  { id: 'all', label: 'All (894)' },
                  { id: 'pooled_host', label: 'Solar Roofs (26)' },
                  { id: 'offtaker', label: 'Shared Members (823)' },
                  { id: 'shaded_excluded', label: 'Shaded (45)' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onChangeCompoundRoleFilter(f.id)}
                    className={`rounded-md border px-2 py-1.5 text-[11px] font-medium cursor-pointer ${
                      compoundRoleFilter === f.id
                        ? 'border-[#14532D] bg-[#ECF3EE] text-[#14532D] font-semibold dark:border-[#22C55E]/50 dark:bg-[#132A1E] dark:text-[#4ADE80]'
                        : 'border-[#E6ECE9] bg-white text-[#52645D] hover:bg-[#F7F9F8] dark:border-[#1F3029] dark:bg-[#14211C] dark:text-[#9EB3A9] dark:hover:bg-[#182822]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 2. Pool Creation & Custom Site Selection */}
          {canCreatePool && (
            <section className="border-t border-[#E6ECE9] pt-4 dark:border-[#1F3029]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xs font-semibold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
                  <span>Custom Solar Pool</span>
                  <InfoTooltip term="solarPool" />
                </h2>
                <button
                  type="button"
                  onClick={onTogglePoolTools}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                    poolToolsOpen
                      ? 'bg-[#14532D] text-white dark:bg-[#22C55E] dark:text-[#04140A]'
                      : 'border border-[#D8E2DC] bg-[#F7F9F8] text-[#1E2925] hover:bg-[#ECF3EE] dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#DCE8E2] dark:hover:bg-[#1B2D25]'
                  }`}
                >
                  {poolToolsOpen ? 'Active' : 'Create Pool'}
                </button>
              </div>

              {!poolToolsOpen ? (
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#64746E] dark:text-[#8DA398]">
                  Pick buildings on the map, draw an area, or auto-select roofs to build your own
                  shared solar group.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {/* Pool Name */}
                  <div>
                    <label
                      htmlFor="solpool-pool-name"
                      className="block text-[11px] font-medium text-[#52645D] dark:text-[#9EB3A9]"
                    >
                      Pool Name
                    </label>
                    <input
                      id="solpool-pool-name"
                      type="text"
                      value={poolName}
                      onChange={(e) => onChangePoolName(e.target.value)}
                      placeholder="e.g. North Cluster Pool"
                      className="mt-1 w-full rounded-md border border-[#D8E2DC] bg-[#FAFBFB] px-2.5 py-1.5 text-xs text-[#111C18] outline-none focus:border-[#14532D] focus:bg-white dark:border-[#293E35] dark:bg-[#14211C] dark:text-[#EDF3F0] dark:focus:border-[#4ADE80] dark:focus:bg-[#101A16]"
                    />
                  </div>

                  {/* Selection Tool Mode */}
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F1F5F3] p-1 dark:bg-[#182620]">
                    {[
                      { id: 'multipick' as const, label: 'Pick', icon: MousePointerClick },
                      { id: 'radius' as const, label: 'Radius', icon: CircleDot },
                      { id: 'polygon' as const, label: 'Polygon', icon: Pentagon },
                    ].map((m) => {
                      const Icon = m.icon;
                      const active = selectionMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onChangeSelectionMode(m.id)}
                          className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-medium cursor-pointer ${
                            active
                              ? 'bg-white text-[#14532D] font-semibold shadow-xs dark:bg-[#101A16] dark:text-[#4ADE80]'
                              : 'text-[#52645D] hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:text-[#EDF3F0]'
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* One-click Law 87 <500 kW Auto-Select */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={onAutoSelectTop500Kw}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#14532D]/30 bg-[#ECF3EE] py-1.5 text-[11.5px] font-semibold text-[#14532D] hover:bg-[#DFECE4] cursor-pointer dark:border-[#22C55E]/35 dark:bg-[#132A1E] dark:text-[#4ADE80] dark:hover:bg-[#193827]"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      <span>Auto-Pick Best Group (&lt; 500 kW)</span>
                    </button>
                    <InfoTooltip term="egypteraCap" />
                  </div>

                  {/* Active Mode Instructions */}
                  {selectionMode === 'radius' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#52645D] dark:text-[#9EB3A9]">Click map to set center</span>
                        <span className="font-mono tabular-nums font-semibold text-[#14532D] dark:text-[#4ADE80]">
                          {radiusMeters} m
                        </span>
                      </div>
                      <input
                        type="range"
                        min={60}
                        max={450}
                        step={10}
                        value={radiusMeters}
                        onChange={(e) => onChangeRadiusMeters(Number(e.target.value))}
                        className="rp-slider w-full"
                      />
                    </div>
                  )}

                  {selectionMode === 'polygon' && (
                    <div className="space-y-2">
                      <div className="text-[11px] text-[#52645D] dark:text-[#9EB3A9]">
                        Click map to place vertices ({polygonVertexCount} points)
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={polygonVertexCount < 3 || polygonClosed}
                          onClick={onClosePolygon}
                          className="flex-1 rounded-md bg-[#14532D] py-1.5 text-[11px] font-semibold text-white hover:bg-[#166534] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]"
                        >
                          {polygonClosed ? 'Boundary Active' : 'Close & Analyze'}
                        </button>
                        <button
                          type="button"
                          onClick={onClearSelection}
                          className="rounded-md border border-[#D8E2DC] bg-white px-2.5 py-1.5 text-[11px] text-[#52645D] hover:text-[#111C18] cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#9EB3A9] dark:hover:text-[#EDF3F0]"
                        >
                          Reset
                        </button>
                      </div>
                    </div>
                  )}

                  {selectionMode === 'multipick' && (
                    <p className="text-[11px] text-[#64746E] dark:text-[#8DA398]">
                      Click individual buildings on the map to add or remove them from this pool.
                    </p>
                  )}

                  {/* Selected Properties List */}
                  <div className="border-t border-[#EDF1EF] pt-2.5 dark:border-[#1F3029]">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[#111C18] dark:text-[#EDF3F0]">
                        Selected Buildings ({capturedFeatures.length})
                      </span>
                      {capturedFeatures.length > 0 && (
                        <button
                          type="button"
                          onClick={onClearSelection}
                          className="inline-flex items-center gap-1 text-[10.5px] text-[#64746E] hover:text-[#DC2626] cursor-pointer dark:text-[#8DA398] dark:hover:text-[#F87171]"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Clear</span>
                        </button>
                      )}
                    </div>

                    {capturedFeatures.length > 0 ? (
                      <>
                        <div className="mt-1.5 max-h-28 space-y-1 overflow-y-auto pr-1">
                          {capturedFeatures.slice(0, 30).map((f) => (
                            <div
                              key={f.properties.id}
                              className="flex items-center justify-between rounded-md bg-[#F7F9F8] px-2 py-1 text-[11px] dark:bg-[#14211C]"
                            >
                              <span className="font-mono text-[#1E2925] dark:text-[#DCE8E2]">
                                #{f.properties.id} · {f.properties.kwp_potential} kWp
                              </span>
                              {selectionMode === 'multipick' && (
                                <button
                                  type="button"
                                  onClick={() => onRemoveCapturedBuilding(f.properties.id)}
                                  aria-label={`Remove building ${f.properties.id}`}
                                  className="text-[#64746E] hover:text-[#DC2626] cursor-pointer dark:text-[#8DA398] dark:hover:text-[#F87171]"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          ))}
                          {capturedFeatures.length > 30 && (
                            <div className="text-[10.5px] text-[#64746E] pl-1 dark:text-[#8DA398]">
                              +{capturedFeatures.length - 30} more buildings selected
                            </div>
                          )}
                        </div>

                        {/* Live Compact Pool Summary */}
                        <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-lg border border-[#E2E8E5] bg-[#F7F9F8] p-2 text-[11px] dark:border-[#1F3029] dark:bg-[#14211C]">
                          <div>
                            <div className="text-[10px] text-[#64746E] dark:text-[#8DA398] flex items-center">
                              <span>Solar Roofs</span>
                              <InfoTooltip term="kwp" size={11} />
                            </div>
                            <div className="font-mono tabular-nums font-semibold text-[#14532D] dark:text-[#4ADE80]">
                              {customAnalysis.selectedHosts.length} · {customAnalysis.totalSolarKwp.toFixed(1)} kWp
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#64746E] dark:text-[#8DA398] flex items-center">
                              <span>Shared Battery</span>
                              <InfoTooltip term="bess" size={11} />
                            </div>
                            <div className="font-mono tabular-nums font-semibold text-[#111C18] dark:text-[#EDF3F0]">
                              {customAnalysis.recommendedBessKwh} kWh
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#64746E] dark:text-[#8DA398] flex items-center">
                              <span>Voltage Drop</span>
                              <InfoTooltip term="voltageDrop" size={11} />
                            </div>
                            <div
                              className={`font-mono tabular-nums font-semibold ${
                                customAnalysis.iecCompliant
                                  ? 'text-[#14532D] dark:text-[#4ADE80]'
                                  : 'text-[#DC2626] dark:text-[#F87171]'
                              }`}
                            >
                              {customAnalysis.estimatedMaxVdropPct.toFixed(2)}%{' '}
                              {customAnalysis.iecCompliant ? 'Pass' : 'Fail'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#64746E] dark:text-[#8DA398] flex items-center">
                              <span>Return (IRR)</span>
                              <InfoTooltip term="irr" size={11} />
                            </div>
                            <div className="font-mono tabular-nums font-semibold text-[#111C18] dark:text-[#EDF3F0]">
                              {customAnalysis.irrPct.toFixed(1)}% · {customAnalysis.paybackYrs.toFixed(1)}y
                            </div>
                          </div>
                        </div>

                        <div className="mt-2 flex gap-1.5">
                          <button
                            type="button"
                            onClick={onProceedToAnalysis}
                            className="flex-1 rounded-md bg-[#14532D] py-1.5 text-[11px] font-semibold text-white hover:bg-[#166534] cursor-pointer dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]"
                          >
                            View Analysis
                          </button>
                          <button
                            type="button"
                            onClick={handleExportCsv}
                            title="Export selected hosts CSV"
                            className="flex items-center justify-center rounded-md border border-[#D8E2DC] bg-white px-2 py-1.5 text-[11px] font-medium text-[#1E2925] hover:bg-[#F7F9F8] cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#DCE8E2] dark:hover:bg-[#1B2D25]"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={handleExportJson}
                            title="Export site audit JSON"
                            className="rounded-md border border-[#D8E2DC] bg-white px-2 py-1.5 text-[11px] font-medium text-[#1E2925] hover:bg-[#F7F9F8] cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#DCE8E2] dark:hover:bg-[#1B2D25]"
                          >
                            JSON
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="mt-1.5 text-[11px] text-[#64746E] dark:text-[#8DA398]">
                        No buildings selected yet.
                      </p>
                    )}
                  </div>

                  {/* Engineering Filter Thresholds */}
                  <details className="border-t border-[#EDF1EF] pt-2.5 dark:border-[#1F3029]">
                    <summary className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#52645D] hover:text-[#111C18] select-none dark:text-[#9EB3A9] dark:hover:text-[#EDF3F0]">
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>Roof Filters &amp; Battery Size</span>
                    </summary>
                    <div className="mt-2.5 space-y-2.5 text-[11px]">
                      <div>
                        <div className="flex justify-between">
                          <span className="text-[#64746E] dark:text-[#8DA398] flex items-center">
                            <span>Min Solar Score</span>
                            <InfoTooltip term="solarScore" size={11} />
                          </span>
                          <span className="font-mono tabular-nums text-[#111C18] dark:text-[#EDF3F0]">
                            &gt;= {config.minSolarScore}/100
                          </span>
                        </div>
                        <input
                          type="range"
                          min={55}
                          max={90}
                          step={1}
                          value={config.minSolarScore}
                          onChange={(e) =>
                            onChangeConfig({ ...config, minSolarScore: Number(e.target.value) })
                          }
                          className="rp-slider mt-1 w-full"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between">
                          <span className="text-[#64746E] dark:text-[#8DA398] flex items-center">
                            <span>Max Shading Loss</span>
                            <InfoTooltip term="shadingLoss" size={11} />
                          </span>
                          <span className="font-mono tabular-nums text-[#111C18] dark:text-[#EDF3F0]">
                            &lt;= {config.maxShadingPct}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={30}
                          step={1}
                          value={config.maxShadingPct}
                          onChange={(e) =>
                            onChangeConfig({ ...config, maxShadingPct: Number(e.target.value) })
                          }
                          className="rp-slider mt-1 w-full"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between">
                          <span className="text-[#64746E] dark:text-[#8DA398] flex items-center">
                            <span>Min Usable Roof Area</span>
                            <InfoTooltip term="usableArea" size={11} />
                          </span>
                          <span className="font-mono tabular-nums text-[#111C18] dark:text-[#EDF3F0]">
                            &gt;= {config.minUsableAreaM2} m²
                          </span>
                        </div>
                        <input
                          type="range"
                          min={20}
                          max={250}
                          step={10}
                          value={config.minUsableAreaM2}
                          onChange={(e) =>
                            onChangeConfig({ ...config, minUsableAreaM2: Number(e.target.value) })
                          }
                          className="rp-slider mt-1 w-full"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between">
                          <span className="text-[#64746E] dark:text-[#8DA398] flex items-center">
                            <span>Battery Size Ratio</span>
                            <InfoTooltip term="bessRatio" size={11} />
                          </span>
                          <span className="font-mono tabular-nums text-[#92400E] dark:text-[#FBBF24]">
                            {config.bessRatioKwhPerKwp.toFixed(1)} kWh/kWp
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1.5}
                          step={0.1}
                          value={config.bessRatioKwhPerKwp}
                          onChange={(e) =>
                            onChangeConfig({
                              ...config,
                              bessRatioKwhPerKwp: Number(e.target.value),
                            })
                          }
                          className="rp-slider rp-slider-amber mt-1 w-full"
                        />
                      </div>

                      <label className="flex items-center justify-between pt-0.5 text-[#33413B] cursor-pointer dark:text-[#B8C9C0]">
                        <span className="flex items-center">
                          <span>Keep under 500 kW limit</span>
                          <InfoTooltip term="egypteraCap" size={11} />
                        </span>
                        <input
                          type="checkbox"
                          checked={config.capAt500Kw}
                          onChange={(e) =>
                            onChangeConfig({ ...config, capAt500Kw: e.target.checked })
                          }
                          className="h-3.5 w-3.5 accent-[#14532D] dark:accent-[#22C55E] cursor-pointer"
                        />
                      </label>
                    </div>
                  </details>
                </div>
              )}
            </section>
          )}
        </div>
      </aside>
    </>
  );
};
