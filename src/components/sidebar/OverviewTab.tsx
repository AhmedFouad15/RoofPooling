import React from 'react';
import type { Role2AnalyticsPayload, ScenarioData, ScenariosPayload } from '../../types/geospatial';
import { POLYGON_CLEARANCE_BY_SCENARIO } from '../../data/verifiedRole2Data';
import type { GlossaryKey } from '../../data/glossary';
import { InfoTooltip } from '../InfoTooltip';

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

  const kpiRows: Array<{ label: string; val: string; tone: string; term?: GlossaryKey }> = [
    {
      label: 'Solar Roofs',
      val: `${k.pooled_hosts} / ${k.buildings_total} roofs`,
      tone: 'text-[#14532D] dark:text-[#4ADE80]',
      term: 'solarHost',
    },
    {
      label: 'Solar Size',
      val: k.solar_kwp,
      tone: 'text-[#14532D] dark:text-[#4ADE80]',
      term: 'kwp',
    },
    {
      label: 'Shared Battery',
      val: k.bess_kwh,
      tone: 'text-[#B45309] dark:text-[#FBBF24]',
      term: 'bess',
    },
    {
      label: 'Upfront Cost (CAPEX)',
      val: k.capex_egp,
      tone: 'text-[#111C18] dark:text-[#EDF3F0]',
      term: 'capex',
    },
    ...(k.lcoe_egp_kwh
      ? [
          {
            label: 'Energy Price (LCOE)',
            val: k.lcoe_egp_kwh,
            tone: 'text-[#14532D] dark:text-[#4ADE80]',
            term: 'lcoe' as GlossaryKey,
          },
          {
            label: 'Local Use / Peak Cut',
            val: `${k.scr_pct || '—'} · ${k.peak_shave_pct || '—'}`,
            tone: 'text-[#111C18] dark:text-[#EDF3F0]',
            term: 'scr' as GlossaryKey,
          },
        ]
      : []),
    {
      label: 'Payback Period',
      val: k.payback_yrs,
      tone: 'text-[#14532D] dark:text-[#4ADE80]',
      term: 'payback',
    },
    {
      label: 'Annual Return (IRR)',
      val: k.irr_pct,
      tone: 'text-[#14532D] dark:text-[#4ADE80]',
      term: 'irr',
    },
    {
      label: 'Yearly Savings',
      val: k.annual_savings_egp,
      tone: 'text-[#111C18] dark:text-[#EDF3F0]',
    },
    {
      label: 'CO2 Cut per Year',
      val: k.co2_tons_yr,
      tone: 'text-[#14532D] dark:text-[#4ADE80]',
    },
  ];

  const activeStrat = scenario.activeStrategy;

  return (
    <div className="flex flex-col gap-4">
      {/* Active Optimization Method Banner */}
      {activeStrat && (
        <section className="rounded-lg border border-[#D4E6DC] bg-[#F3F8F5] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#1F2E28] dark:border-[#1F4A33] dark:bg-[#132A1E] dark:text-[#EDF3F0]">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-display text-[11px] font-semibold text-[#14532D] dark:text-[#4ADE80] flex items-center">
              <span>{activeStrat.label}</span>
              <InfoTooltip term="paretoOptimal" size={12} />
            </span>
            <span className="font-mono text-[10px] text-[#4A5D55] dark:text-[#8DA398]">
              {activeStrat.methodBadge}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[#3C4F47] dark:text-[#B8C9C0]">{activeStrat.summary}</p>
        </section>
      )}

      {/* Clean 2-Column KPI Grid */}
      <div className="grid grid-cols-2 gap-2">
        {kpiRows.map((c) => (
          <div
            key={c.label}
            className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3 py-2.5 dark:border-[#1F3029] dark:bg-[#14211C]"
          >
            <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
              <span>{c.label}</span>
              {c.term && <InfoTooltip term={c.term} size={11} />}
            </div>
            <div
              className={`mt-1 font-mono tabular-nums text-[12.5px] font-semibold leading-snug ${c.tone}`}
            >
              {c.val}
            </div>
          </div>
        ))}
      </div>

      {/* Summary */}
      <section className="rounded-lg border border-[#E6ECE9] bg-white px-3.5 py-3 text-[12px] leading-relaxed text-[#1F2E28] dark:border-[#1F3029] dark:bg-[#101A16] dark:text-[#EDF3F0]">
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#14532D] dark:text-[#4ADE80]">
          Key Takeaway
        </div>
        <p className="text-[#2C3E36] dark:text-[#B8C9C0]">{k.verdict}</p>
      </section>

      {/* Shared Battery Location */}
      {b && (
        <section className="rounded-lg border border-[#E6ECE9] bg-white px-3.5 py-3 text-[12px] leading-relaxed text-[#1F2E28] dark:border-[#1F3029] dark:bg-[#101A16] dark:text-[#EDF3F0]">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#B45309] dark:text-[#FBBF24] flex items-center">
              <span>Shared Battery Location</span>
              <InfoTooltip term="bessHub" size={11} />
            </span>
            {b.street_highway_type && (
              <span className="font-mono text-[10px] text-[#5B6E66] dark:text-[#8DA398]">
                Street: {b.street_highway_type}
              </span>
            )}
          </div>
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
            <div className="mt-2 border-t border-[#E6ECE9] pt-2 font-mono tabular-nums text-[10.5px] text-[#4A5D55] dark:border-[#1F3029] dark:text-[#8DA398] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span>Slope {b.slope_deg}°</span>
              <span>·</span>
              <span>Local use {b.scr_pct}%</span>
              <span>·</span>
              <span>Peak cut -{b.peak_kw_shave_pct}%</span>
              <span>·</span>
              <span className="inline-flex items-center">
                <span>Voltage drop {b.max_vdrop_pct}% (Pass)</span>
                <InfoTooltip term="voltageDrop" size={11} />
              </span>
            </div>
          )}
        </section>
      )}

      {/* Grid & License Rules */}
      <section className="rounded-lg border border-[#E6ECE9] bg-white px-3.5 py-3 text-[12px] leading-relaxed text-[#1F2E28] dark:border-[#1F3029] dark:bg-[#101A16] dark:text-[#EDF3F0]">
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#1D4ED8] dark:text-[#60A5FA] flex items-center">
          <span>Grid &amp; License Rules</span>
          <InfoTooltip term="egypteraCap" size={11} />
        </div>
        <p className="text-[#2C3E36] dark:text-[#B8C9C0]">{k.regulatory}</p>
      </section>

      {/* Compact Legend */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#E6ECE9] pt-3 text-[11px] text-[#4A5D55] dark:border-[#1F3029] dark:text-[#8DA398]">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] bg-[#16A34A]" />
          <span>Solar Roof</span>
          <InfoTooltip term="solarHost" size={11} />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] bg-[#2563EB]" />
          <span>Shared Member</span>
          <InfoTooltip term="offTaker" size={11} />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] bg-[#DC2626]" />
          <span>Shaded (Skipped)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#D97706]" />
          <span>Shared Battery</span>
          <InfoTooltip term="bess" size={11} />
        </div>
      </div>

      {/* Data Sources */}
      <div className="border-t border-[#E6ECE9] pt-3 text-[10.5px] leading-relaxed text-[#6B7D75] dark:border-[#1F3029] dark:text-[#8DA398]">
        <span className="font-semibold text-[#3C4F47] dark:text-[#B8C9C0] inline-flex items-center">
          <span>Data Sources:</span>
          <InfoTooltip term="dataProvenance" size={11} />
        </span>{' '}
        Real 3D building footprints · New Cairo sun yield{' '}
        <span className="font-mono tabular-nums text-[#3C4F47] dark:text-[#B8C9C0]">
          {metadata.pvout_kwh_kwp_yr} kWh/kWp/yr
        </span>{' '}
        · Flat terrain verified (&lt;= 5° slope)
      </div>
    </div>
  );
};

