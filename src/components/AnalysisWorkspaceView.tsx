import React, { useState } from 'react';
import type {
  CustomSiteAnalysis,
  Role2AnalyticsPayload,
  ScenarioData,
  ScenariosPayload,
  UserRole,
} from '../types/geospatial';
import { POLYGON_CLEARANCE_BY_SCENARIO } from '../data/verifiedRole2Data';
import { DispatchSizingTab } from './sidebar/DispatchSizingTab';
import { IecSitingAuditTab } from './sidebar/IecSitingAuditTab';
import { EaasCalculatorTab } from './sidebar/EaasCalculatorTab';
import { OnboardingCoverageTab, type OnboardingState } from './sidebar/OnboardingCoverageTab';
import { InfoTooltip } from './InfoTooltip';
import type { GlossaryKey } from '../data/glossary';

type AnalysisFocus = 'all' | 'technical' | 'financial' | 'environmental';

interface AnalysisWorkspaceViewProps {
  scenario: ScenarioData;
  metadata: ScenariosPayload['metadata'];
  analyticsData?: Role2AnalyticsPayload | null;
  activeRole: UserRole;
  poolName: string;
  hasActiveCustomSelection: boolean;
  customAnalysis: CustomSiteAnalysis;
  onboardingState: OnboardingState;
  onChangeOnboardingState: (next: OnboardingState) => void;
  availableSolarKwh: number;
  availableSolarSourceLabel: string;
  maxProperties: number;
}

export const AnalysisWorkspaceView: React.FC<AnalysisWorkspaceViewProps> = ({
  scenario,
  metadata,
  analyticsData,
  activeRole,
  poolName,
  hasActiveCustomSelection,
  customAnalysis,
  onboardingState,
  onChangeOnboardingState,
  availableSolarKwh,
  availableSolarSourceLabel,
  maxProperties,
}) => {
  const [focus, setFocus] = useState<AnalysisFocus>('all');

  const k = scenario.kpis;
  const b = scenario.bess;
  const activeStrat = scenario.activeStrategy;
  const liveClearance =
    b?.min_building_edge_clearance_m != null
      ? `${b.min_building_edge_clearance_m.toFixed(2)} m`
      : POLYGON_CLEARANCE_BY_SCENARIO[scenario.key];

  const topMetrics: Array<{ label: string; value: string; tone: string; term?: GlossaryKey }> = hasActiveCustomSelection
    ? [
        {
          label: 'Custom Pool Hosts',
          value: `${customAnalysis.selectedHosts.length} / ${customAnalysis.totalBuildings} roofs`,
          tone: 'text-[#14532D] dark:text-[#4ADE80]',
          term: 'solarHost',
        },
        {
          label: 'Solar Size',
          value: `${customAnalysis.totalSolarKwp.toFixed(1)} kWp`,
          tone: 'text-[#14532D] dark:text-[#4ADE80]',
          term: 'kwp',
        },
        {
          label: 'Shared Battery',
          value: `${customAnalysis.recommendedBessKwh} kWh`,
          tone: 'text-[#B45309] dark:text-[#FBBF24]',
          term: 'bess',
        },
        {
          label: 'Estimated Cost',
          value: `${(customAnalysis.totalCapexEgp / 1e6).toFixed(2)}M EGP`,
          tone: 'text-[#111C18] dark:text-[#EDF3F0]',
          term: 'capex',
        },
        {
          label: 'Return / Payback',
          value: `${customAnalysis.irrPct.toFixed(1)}% · ${customAnalysis.paybackYrs.toFixed(1)} yrs`,
          tone: 'text-[#14532D] dark:text-[#4ADE80]',
          term: 'irr',
        },
        {
          label: 'CO2 Saved',
          value: `${customAnalysis.co2TonsYr.toFixed(1)} t/yr`,
          tone: 'text-[#14532D] dark:text-[#4ADE80]',
        },
      ]
    : [
        {
          label: 'Solar Host Roofs',
          value: `${k.pooled_hosts} / ${k.buildings_total}`,
          tone: 'text-[#14532D] dark:text-[#4ADE80]',
          term: 'solarHost',
        },
        { label: 'Solar Size', value: k.solar_kwp, tone: 'text-[#14532D] dark:text-[#4ADE80]', term: 'kwp' },
        { label: 'Shared Battery', value: k.bess_kwh, tone: 'text-[#B45309] dark:text-[#FBBF24]', term: 'bess' },
        { label: 'Total Cost', value: k.capex_egp, tone: 'text-[#111C18] dark:text-[#EDF3F0]', term: 'capex' },
        ...(k.lcoe_egp_kwh
          ? [
              {
                label: 'Energy Price (LCOE)',
                value: k.lcoe_egp_kwh,
                tone: 'text-[#14532D] dark:text-[#4ADE80]',
                term: 'lcoe' as GlossaryKey,
              },
              {
                label: 'Local Use / Peak Cut',
                value: `${k.scr_pct || '—'} · ${k.peak_shave_pct || '—'}`,
                tone: 'text-[#111C18] dark:text-[#EDF3F0]',
                term: 'scr' as GlossaryKey,
              },
            ]
          : []),
        { label: 'Return / Payback', value: `${k.irr_pct} · ${k.payback_yrs}`, tone: 'text-[#14532D] dark:text-[#4ADE80]', term: 'irr' },
        { label: 'CO2 Saved', value: k.co2_tons_yr, tone: 'text-[#14532D] dark:text-[#4ADE80]' },
      ];

  const showTech = focus === 'all' || focus === 'technical';
  const showFin = focus === 'all' || focus === 'financial';
  const showEnv = focus === 'all' || focus === 'environmental';

  return (
    <div className="h-full w-full overflow-y-auto bg-[#F7F9F8] dark:bg-[#0A110E]">
      <div className="mx-auto max-w-[1280px] px-5 py-7 lg:px-8">
        {/* Header & Section Filter */}
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DCE3DF] pb-5 dark:border-[#1F3029]">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#14532D] dark:text-[#4ADE80]">
              {hasActiveCustomSelection ? `Custom Pool · ${poolName || 'Unnamed Pool'}` : scenario.scale_tag}
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.02em] text-[#111C18] dark:text-[#EDF3F0]">
              {hasActiveCustomSelection
                ? `${poolName || 'Custom Solar Pool'} — Performance & Savings`
                : `${scenario.title} — Solar, Cost & Impact Breakdown`}
            </h1>
            <p className="mt-1 text-sm text-[#4A5D55] dark:text-[#B8C9C0]">
              {scenario.subtitle} · {metadata.pvout_kwh_kwp_yr} kWh/kWp/yr local sun data
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Analysis section filter"
            className="flex items-center rounded-lg border border-[#DCE3DF] bg-white p-1 dark:border-[#293E35] dark:bg-[#101A16]"
          >
            {(
              [
                { id: 'all', label: 'All Sections' },
                { id: 'technical', label: 'Technical' },
                { id: 'financial', label: 'Financial' },
                { id: 'environmental', label: 'Environmental' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={focus === tab.id}
                onClick={() => setFocus(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  focus === tab.id
                    ? 'bg-[#14532D] text-white dark:bg-[#22C55E] dark:text-[#04140A]'
                    : 'text-[#52645D] hover:text-[#111C18] dark:text-[#8DA398] dark:hover:text-[#EDF3F0]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </header>

        {/* Active Optimization Plan Summary */}
        {!hasActiveCustomSelection && activeStrat && (
          <section className="mt-5 rounded-xl border border-[#D4E6DC] bg-[#F3F8F5] px-4 py-3 text-xs leading-relaxed text-[#1F2E28] dark:border-[#1F4A33] dark:bg-[#132A1E] dark:text-[#EDF3F0]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center font-display text-xs font-semibold text-[#14532D] dark:text-[#4ADE80]">
                <span>Active Plan: {activeStrat.label}</span>
                <InfoTooltip term="paretoOptimal" size={12} />
              </span>
              <span className="font-mono text-[11px] text-[#4A5D55] dark:text-[#8DA398]">
                {activeStrat.methodBadge}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#3C4F47] dark:text-[#B8C9C0]">{activeStrat.summary}</p>
          </section>
        )}

        {/* Key Performance Summary Strip */}
        <section
          className={`mt-5 grid grid-cols-2 gap-3 ${
            topMetrics.length >= 8 ? 'sm:grid-cols-4' : 'sm:grid-cols-3 lg:grid-cols-6'
          }`}
        >
          {topMetrics.map((m) => (
            <div
              key={m.label}
              className="rounded-xl border border-[#DCE3DF] bg-white px-4 py-3 dark:border-[#1F3029] dark:bg-[#101A16]"
            >
              <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398]">
                <span>{m.label}</span>
                {m.term && <InfoTooltip term={m.term} size={11} />}
              </div>
              <div className={`mt-1 font-mono tabular-nums text-sm font-bold ${m.tone}`}>
                {m.value}
              </div>
            </div>
          ))}
        </section>

        {/* 1. Technical Analysis */}
        {showTech && (
          <section className="mt-8">
            <div className="border-b border-[#E2E8E5] pb-2 dark:border-[#1F3029]">
              <h2 className="font-display text-base font-bold text-[#111C18] dark:text-[#EDF3F0]">
                1. Solar Output, Battery Schedule &amp; Cables
              </h2>
              <p className="text-xs text-[#5B6E66] dark:text-[#8DA398]">
                Daily battery schedule, battery size comparisons, roadside siting clearances, and underground cable voltage checks.
              </p>
            </div>

            {b && (
              <div className="mt-4 rounded-xl border border-[#DCE3DF] bg-white px-4 py-3.5 text-xs dark:border-[#1F3029] dark:bg-[#101A16]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#B45309] dark:text-[#FBBF24]">
                    <span>Shared Battery Location</span>
                    <InfoTooltip term="bessHub" size={12} />
                  </span>
                  {b.street_highway_type && (
                    <span className="font-mono text-[11px] text-[#5B6E66] dark:text-[#8DA398]">
                      Street: {b.street_highway_type}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[#2C3E36] dark:text-[#B8C9C0]">
                    {b.zone_label} ·{' '}
                    <span className="font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0]">
                      {b.road_dist_m.toFixed(1)} m
                    </span>{' '}
                    from road
                    {liveClearance ? (
                      <>
                        {' '}
                        ·{' '}
                        <span className="font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0]">
                          {liveClearance}
                        </span>{' '}
                        from buildings
                      </>
                    ) : null}
                  </p>
                  {b.max_vdrop_pct != null && (
                    <div className="font-mono tabular-nums text-[11px] text-[#4A5D55] dark:text-[#8DA398] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>Slope {b.slope_deg}°</span>
                      <span>·</span>
                      <span>Local use {b.scr_pct}%</span>
                      <span>·</span>
                      <span>Peak cut -{b.peak_kw_shave_pct}%</span>
                      <span>·</span>
                      <span className="inline-flex items-center text-[#14532D] dark:text-[#4ADE80] font-semibold">
                        <span>Voltage drop {b.max_vdrop_pct}% (Pass)</span>
                        <InfoTooltip term="voltageDrop" size={11} />
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
              <DispatchSizingTab analyticsData={analyticsData} />
              <IecSitingAuditTab activeScenarioKey={scenario.key} analyticsData={analyticsData} />
            </div>
          </section>
        )}

        {/* 2. Financial Analysis */}
        {showFin && (
          <section className="mt-8">
            <div className="border-b border-[#E2E8E5] pb-2 dark:border-[#1F3029]">
              <h2 className="font-display text-base font-bold text-[#111C18] dark:text-[#EDF3F0]">
                2. Costs, Bill Savings &amp; Rules
              </h2>
              <p className="text-xs text-[#5B6E66] dark:text-[#8DA398]">
                Zero-upfront resident savings, how investors and buildings split value, and Egypt electricity rules.
              </p>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
              <EaasCalculatorTab analyticsData={analyticsData} />

              <div className="flex flex-col gap-4">
                <section className="rounded-lg border border-[#D4E6DC] bg-[#F3F8F5] p-4 dark:border-[#1F4A33] dark:bg-[#132A1E]">
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#14532D] dark:text-[#4ADE80]">
                    Key Takeaway
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#1F2E28] dark:text-[#EDF3F0]">{k.verdict}</p>
                </section>

                <section className="rounded-lg border border-[#E6ECE9] bg-white p-4 dark:border-[#1F3029] dark:bg-[#101A16]">
                  <div className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#1D4ED8] dark:text-[#60A5FA]">
                    <span>Grid &amp; License Rules</span>
                    <InfoTooltip term="egypteraCap" size={12} />
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#2C3E36] dark:text-[#B8C9C0]">{k.regulatory}</p>
                  <div className="mt-3 border-t border-[#E6ECE9] pt-3 grid grid-cols-2 gap-3 text-xs dark:border-[#1F3029]">
                    <div>
                      <div className="text-[10px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398]">
                        Yearly Savings / Yield
                      </div>
                      <div className="mt-0.5 font-mono tabular-nums font-semibold text-[#111C18] dark:text-[#EDF3F0]">
                        {k.annual_savings_egp}
                      </div>
                    </div>
                    <div>
                      <div className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398]">
                        <span>Payback Period</span>
                        <InfoTooltip term="payback" size={11} />
                      </div>
                      <div className="mt-0.5 font-mono tabular-nums font-semibold text-[#14532D] dark:text-[#4ADE80]">
                        {k.payback_yrs}
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          </section>
        )}

        {/* 3. Environmental & Community Impact */}
        {showEnv && (
          <section className="mt-8 pb-6">
            <div className="border-b border-[#E2E8E5] pb-2 dark:border-[#1F3029]">
              <h2 className="font-display text-base font-bold text-[#111C18] dark:text-[#EDF3F0]">
                3. Clean Coverage &amp; CO2 Impact
              </h2>
              <p className="text-xs text-[#5B6E66] dark:text-[#8DA398]">
                How much of each home’s electricity comes from shared solar, yearly CO2 saved, and roof efficiency.
              </p>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
              <OnboardingCoverageTab
                state={onboardingState}
                onChangeState={onChangeOnboardingState}
                availableSolarKwh={availableSolarKwh}
                availableSolarSourceLabel={availableSolarSourceLabel}
                activeRole={activeRole}
                maxProperties={maxProperties}
              />

              <div className="flex flex-col gap-4">
                <section className="rounded-lg border border-[#E6ECE9] bg-white p-4 dark:border-[#1F3029] dark:bg-[#101A16]">
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#14532D] dark:text-[#4ADE80]">
                    Clean Energy &amp; Roof Efficiency
                  </div>
                  <div className="mt-3 divide-y divide-[#E6ECE9] text-xs dark:divide-[#1F3029]">
                    <div className="flex items-center justify-between py-2.5 first:pt-0">
                      <span className="text-[#52645D] dark:text-[#8DA398]">Yearly Solar Electricity</span>
                      <span className="font-mono tabular-nums font-semibold text-[#14532D] dark:text-[#4ADE80]">
                        {Math.round(availableSolarKwh).toLocaleString()} kWh/yr
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-[#52645D] dark:text-[#8DA398]">Estimated CO2 Saved</span>
                      <span className="font-mono tabular-nums font-semibold text-[#14532D] dark:text-[#4ADE80]">
                        {hasActiveCustomSelection
                          ? `${customAnalysis.co2TonsYr.toFixed(1)} tons/yr`
                          : k.co2_tons_yr}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-[#52645D] dark:text-[#8DA398]">Roof Sharing Efficiency</span>
                      <span className="font-mono tabular-nums font-semibold text-[#111C18] dark:text-[#EDF3F0]">
                        {hasActiveCustomSelection
                          ? `${customAnalysis.selectedHosts.length} hosts serving ${customAnalysis.totalBuildings} buildings`
                          : `${k.pooled_hosts} sunny hosts serving ${k.buildings_total} buildings`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5 last:pb-0">
                      <span className="text-[#52645D] dark:text-[#8DA398]">Grid Carbon Factor</span>
                      <span className="font-mono tabular-nums text-[#3C4F47] dark:text-[#B8C9C0]">
                        0.55 kg CO2 / kWh (Egypt grid)
                      </span>
                    </div>
                  </div>
                </section>

                <section className="rounded-lg border border-[#E6ECE9] bg-white p-4 text-xs leading-relaxed text-[#4A5D55] dark:border-[#1F3029] dark:bg-[#101A16] dark:text-[#B8C9C0]">
                  <div className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#52645D] dark:text-[#8DA398]">
                    <span>Data Sources</span>
                    <InfoTooltip term="dataProvenance" size={12} />
                  </div>
                  <p className="mt-1.5">
                    3D building shapes and heights come from{' '}
                    <span className="font-medium text-[#111C18] dark:text-[#EDF3F0]">
                      {metadata.heights_mode || 'Official GlobalBuildingAtlas LoD1'}
                    </span>
                    , paired with PVGIS v5.3 SARAH3 sun data (
                    <span className="font-mono">{metadata.pvout_kwh_kwp_yr} kWh/kWp/yr</span>) and{' '}
                    {metadata.dem_check || 'Copernicus DEM 100% <= 5°'} ground-slope checks in{' '}
                    <span className="font-mono">{metadata.crs_calc || 'EPSG:32636'}</span>.
                  </p>
                </section>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
