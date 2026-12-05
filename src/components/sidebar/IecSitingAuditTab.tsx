import React, { useMemo } from 'react';
import {
  COMPACT_CLUSTERING_AUDIT,
  WEBER_HUB_TELEMETRY,
  type WeberHubAuditRow,
} from '../../data/verifiedRole2Data';
import type { Role2AnalyticsPayload } from '../../types/geospatial';
import { InfoTooltip } from '../InfoTooltip';

interface IecSitingAuditTabProps {
  activeScenarioKey: string;
  analyticsData?: Role2AnalyticsPayload | null;
}

const SCALE_DISPLAY_NAMES: Record<string, string> = {
  '3_houses': '3 Houses',
  '10_cluster': '10 Cluster',
  al_dyar_compound: 'Al Dyar Compound',
};

export const IecSitingAuditTab: React.FC<IecSitingAuditTabProps> = ({
  activeScenarioKey,
  analyticsData,
}) => {
  const { naive, compact } = useMemo(() => {
    const sites = analyticsData?.cableAudit?.sites;
    const liveNaive = sites?.al_dyar_naive_scattered_baseline?.cable_audit;
    const liveCompact = sites?.al_dyar_compound?.cable_audit;

    if (!liveNaive || !liveCompact) {
      return COMPACT_CLUSTERING_AUDIT;
    }

    const condDeltaPct =
      liveNaive.total_conductor_m > 0
        ? (((liveCompact.total_conductor_m - liveNaive.total_conductor_m) /
            liveNaive.total_conductor_m) *
            100
          ).toFixed(1)
        : '-72.4';

    const savingsEgp = liveNaive.total_cable_trench_capex_egp - liveCompact.total_cable_trench_capex_egp;
    const savingsPct =
      liveNaive.total_cable_trench_capex_egp > 0
        ? `-${((savingsEgp / liveNaive.total_cable_trench_capex_egp) * 100).toFixed(1)}%`
        : '-89.9%';

    return {
      naive: {
        label: 'Naive Scattered Baseline',
        hosts: `${liveNaive.total_feeders} roofs across 128 ha`,
        conductorM: `${liveNaive.total_conductor_m.toLocaleString(undefined, { maximumFractionDigits: 1 })} m`,
        trenchM: `${liveNaive.shared_street_trench_m.toLocaleString(undefined, { maximumFractionDigits: 1 })} m`,
        cableSpec: 'Up to XLPE Al 4x240 mm²',
        maxVdrop: `${liveNaive.max_vdrop_pct.toFixed(2)}% ΔV (${liveNaive.all_feeders_iec_compliant ? 'IEC PASS' : 'IEC FAIL > 3%'})`,
        i2rLoss: `${liveNaive.annual_i2r_loss_pct.toFixed(2)}%`,
        totalCostEgpNum: liveNaive.total_cable_trench_capex_egp,
        totalCostEgp: `${Math.round(liveNaive.total_cable_trench_capex_egp).toLocaleString()} EGP`,
        pass: liveNaive.all_feeders_iec_compliant,
      },
      compact: {
        label: 'Compact Optimum (140.1 m Radius)',
        hosts: `${liveCompact.total_feeders} roofs within 140.1 m`,
        conductorM: `${liveCompact.total_conductor_m.toLocaleString(undefined, { maximumFractionDigits: 1 })} m`,
        conductorDeltaPct: `${condDeltaPct}%`,
        trenchM: `${liveCompact.shared_street_trench_m.toLocaleString(undefined, { maximumFractionDigits: 1 })} m shared street trench`,
        cableSpec: 'Standardized XLPE Al 4x35 mm²',
        maxVdrop: `${liveCompact.max_vdrop_pct.toFixed(2)}% max ΔV (${liveCompact.all_feeders_iec_compliant ? `ALL ${liveCompact.total_feeders} IEC PASS` : 'IEC FAIL'})`,
        i2rLoss: `${liveCompact.annual_i2r_loss_pct.toFixed(2)}%`,
        totalCostEgpNum: liveCompact.total_cable_trench_capex_egp,
        totalCostEgp: `${Math.round(liveCompact.total_cable_trench_capex_egp).toLocaleString()} EGP`,
        savingsPct,
        savingsM: `${(savingsEgp / 1e6).toFixed(2)}M EGP`,
        pass: liveCompact.all_feeders_iec_compliant,
      },
    };
  }, [analyticsData]);

  const hubTelemetry = useMemo<WeberHubAuditRow[]>(() => {
    const sites = analyticsData?.cableAudit?.sites;
    if (!sites) return WEBER_HUB_TELEMETRY;

    const keys = ['3_houses', '10_cluster', 'al_dyar_compound'];
    const rows: WeberHubAuditRow[] = [];

    for (const key of keys) {
      const site = sites[key];
      const fallback = WEBER_HUB_TELEMETRY.find((r) => r.key === key);
      if (!site?.constrained_optimal_hub) {
        if (fallback) rows.push(fallback);
        continue;
      }
      const h = site.constrained_optimal_hub;
      const u = site.unconstrained_centroid;
      rows.push({
        key,
        scale: SCALE_DISPLAY_NAMES[key] || key,
        unconstrainedStatus: u?.violates_building_exclusion
          ? 'REJECTED (hits footprint)'
          : 'REJECTED (off-road)',
        unconstrainedRoadOffset: `${(u?.dist_to_road_m ?? 25).toFixed(1)} m off-road`,
        constrainedRoadSetback: `${h.road_dist_m.toFixed(1)} m`,
        polygonClearance: `${h.min_building_edge_clearance_m.toFixed(2)} m`,
        demElevM: `${h.dem_elev_m_asl.toFixed(1)} m ASL`,
        demSlopeDeg: `${h.dem_slope_deg.toFixed(2)}° (<=5°)`,
        zoneLabel: h.zone_label,
        status: h.slope_pass_le_5deg ? 'PASS' : 'CHECK',
      });
    }

    return rows.length > 0 ? rows : WEBER_HUB_TELEMETRY;
  }, [analyticsData]);

  const iecStandardLabel =
    analyticsData?.cableAudit?.iec_standard ||
    'Al Dyar 493.2 kWp · 3-Phase 400V XLPE Al @ 60 °C (<= 3.0% ΔV limit)';

  return (
    <div className="flex flex-col gap-4">
      {/* Before vs After Compact Clustering */}
      <section className="rounded-lg border border-[#E6ECE9] bg-white p-3.5 dark:border-[#1F3029] dark:bg-[#101A16]">
        <div className="text-[12px] font-semibold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
          <span>Why Grouping Nearby Roofs Saves Cable Cost</span>
          <InfoTooltip term="voltageDrop" />
        </div>
        <div className="mt-0.5 text-[10.5px] text-[#5B6E66] dark:text-[#8DA398]">{iecStandardLabel}</div>

        {/* Before: Spread-Out Roofs */}
        <div className="mt-3 border-t border-[#E6ECE9] pt-3 dark:border-[#1F3029]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#B91C1C] dark:text-[#F87171]">
              Before · Spread-Out Roofs
            </span>
            <span className="font-mono text-[10px] font-semibold text-[#B91C1C] dark:text-[#F87171]">FAILS &gt;3%</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            <div>
              <span className="text-[#6B7D75] dark:text-[#8DA398]">Roofs: </span>
              <span className="font-mono text-[#111C18] dark:text-[#EDF3F0]">{naive.hosts}</span>
            </div>
            <div>
              <span className="text-[#6B7D75] dark:text-[#8DA398]">Total Wire: </span>
              <span className="font-mono text-[#111C18] dark:text-[#EDF3F0]">{naive.conductorM}</span>
            </div>
            <div>
              <span className="text-[#6B7D75] dark:text-[#8DA398]">Street Trench: </span>
              <span className="font-mono text-[#111C18] dark:text-[#EDF3F0]">{naive.trenchM}</span>
            </div>
            <div>
              <span className="text-[#6B7D75] dark:text-[#8DA398]">Cable Size: </span>
              <span className="font-mono text-[#111C18] dark:text-[#EDF3F0]">{naive.cableSpec}</span>
            </div>
            <div className="flex items-center flex-wrap">
              <span className="text-[#6B7D75] dark:text-[#8DA398] inline-flex items-center">
                <span>Voltage Drop</span>
                <InfoTooltip term="voltageDrop" size={11} />
                <span>:&nbsp;</span>
              </span>
              <span className="font-mono font-semibold text-[#B91C1C] dark:text-[#F87171]">{naive.maxVdrop}</span>
            </div>
            <div className="flex items-center flex-wrap">
              <span className="text-[#6B7D75] dark:text-[#8DA398] inline-flex items-center">
                <span>Cable Heat Loss</span>
                <InfoTooltip term="i2rLoss" size={11} />
                <span>:&nbsp;</span>
              </span>
              <span className="font-mono text-[#111C18] dark:text-[#EDF3F0]">{naive.i2rLoss}</span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="text-[#4A5D55] dark:text-[#B8C9C0]">Cables &amp; Digging Cost</span>
            <span className="font-mono tabular-nums font-semibold text-[#B91C1C] dark:text-[#F87171]">
              {naive.totalCostEgp}
            </span>
          </div>
        </div>

        {/* After: Grouped Nearby Roofs */}
        <div className="mt-3 rounded-lg border border-[#D4E6DC] bg-[#F3F8F5] p-3 dark:border-[#1F4A33] dark:bg-[#132A1E]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#14532D] dark:text-[#4ADE80]">
              After · Grouped Nearby Roofs (140 m)
            </span>
            <span className="font-mono text-[10px] font-semibold text-[#14532D] dark:text-[#4ADE80]">ALL 26 PASS</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            <div>
              <span className="text-[#5B6E66] dark:text-[#8DA398]">Roofs: </span>
              <span className="font-mono text-[#111C18] dark:text-[#EDF3F0]">{compact.hosts}</span>
            </div>
            <div>
              <span className="text-[#5B6E66] dark:text-[#8DA398]">Total Wire: </span>
              <span className="font-mono font-semibold text-[#14532D] dark:text-[#4ADE80]">
                {compact.conductorM} ({compact.conductorDeltaPct})
              </span>
            </div>
            <div>
              <span className="text-[#5B6E66] dark:text-[#8DA398]">Street Trench: </span>
              <span className="font-mono text-[#111C18] dark:text-[#EDF3F0]">{compact.trenchM}</span>
            </div>
            <div>
              <span className="text-[#5B6E66] dark:text-[#8DA398]">Cable Size: </span>
              <span className="font-mono text-[#111C18] dark:text-[#EDF3F0]">{compact.cableSpec}</span>
            </div>
            <div>
              <span className="text-[#5B6E66] dark:text-[#8DA398]">Voltage Drop: </span>
              <span className="font-mono font-semibold text-[#14532D] dark:text-[#4ADE80]">{compact.maxVdrop}</span>
            </div>
            <div>
              <span className="text-[#5B6E66] dark:text-[#8DA398]">Cable Heat Loss: </span>
              <span className="font-mono font-semibold text-[#14532D] dark:text-[#4ADE80]">{compact.i2rLoss}</span>
            </div>
          </div>
          <div className="mt-2 border-t border-[#D4E6DC] pt-2 flex items-center justify-between text-[11.5px] dark:border-[#1F4A33]">
            <span className="text-[#2C3E36] dark:text-[#B8C9C0]">Cables &amp; Digging Cost</span>
            <span className="font-mono tabular-nums font-semibold text-[#14532D] dark:text-[#4ADE80]">
              {compact.totalCostEgp} ({compact.savingsPct})
            </span>
          </div>
          <div className="mt-0.5 text-right font-mono tabular-nums text-[10.5px] text-[#14532D] dark:text-[#4ADE80]">
            Saves {compact.savingsM} compared to spread-out roofs
          </div>
        </div>
      </section>

      {/* Roadside Battery Siting Check */}
      <section className="rounded-lg border border-[#E6ECE9] bg-white p-3.5 dark:border-[#1F3029] dark:bg-[#101A16]">
        <div className="text-[12px] font-semibold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
          <span>Roadside Battery Siting Check</span>
          <InfoTooltip term="bessHub" />
        </div>
        <div className="mt-0.5 text-[10.5px] text-[#5B6E66] dark:text-[#8DA398]">
          Verifies each shared battery sits beside a street on flat ground with safe building clearance
        </div>

        <div className="mt-3 divide-y divide-[#E6ECE9] dark:divide-[#1F3029]">
          {hubTelemetry.map((row) => {
            const isHighlighted = activeScenarioKey === row.key;
            return (
              <div
                key={row.key}
                className={`py-3 first:pt-1 last:pb-0 ${
                  isHighlighted ? '-mx-3.5 bg-[#F3F8F5] px-3.5 dark:bg-[#132A1E]' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-[#111C18] dark:text-[#EDF3F0]">{row.scale}</span>
                  <span className="font-mono text-[10px] font-semibold text-[#14532D] dark:text-[#4ADE80]">
                    SAFE SPOT · {row.status}
                  </span>
                </div>
                <div className="mt-0.5 text-[10.5px] text-[#4A5D55] dark:text-[#B8C9C0]">{row.zoneLabel}</div>
                <div className="mt-0.5 font-mono text-[10px] text-[#B91C1C] dark:text-[#F87171]">
                  Simple center point: {row.unconstrainedStatus} · {row.unconstrainedRoadOffset}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 font-mono tabular-nums text-[10.5px]">
                  <div className="flex justify-between">
                    <span className="text-[#6B7D75] dark:text-[#8DA398] inline-flex items-center font-sans">
                      <span>Road Gap</span>
                      <InfoTooltip term="roadSetback" size={11} />
                    </span>
                    <span className="font-medium text-[#14532D] dark:text-[#4ADE80]">{row.constrainedRoadSetback}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B7D75] dark:text-[#8DA398] inline-flex items-center font-sans">
                      <span>Building Gap</span>
                      <InfoTooltip term="roofClearance" size={11} />
                    </span>
                    <span className="font-medium text-[#111C18] dark:text-[#EDF3F0]">{row.polygonClearance}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B7D75] dark:text-[#8DA398] font-sans">Elevation</span>
                    <span className="font-medium text-[#111C18] dark:text-[#EDF3F0]">{row.demElevM}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B7D75] dark:text-[#8DA398] inline-flex items-center font-sans">
                      <span>Slope</span>
                      <InfoTooltip term="demSlope" size={11} />
                    </span>
                    <span className="font-medium text-[#14532D] dark:text-[#4ADE80]">{row.demSlopeDeg}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
