import React from 'react';
import { COMPACT_CLUSTERING_AUDIT, WEBER_HUB_TELEMETRY } from '../../data/verifiedRole2Data';

interface IecSitingAuditTabProps {
  activeScenarioKey: string;
}

export const IecSitingAuditTab: React.FC<IecSitingAuditTabProps> = ({ activeScenarioKey }) => {
  const { naive, compact } = COMPACT_CLUSTERING_AUDIT;

  return (
    <div className="flex flex-col gap-3.5">
      {/* Before vs After Compact Clustering Card (Al Dyar 493.2 kWp) */}
      <section className="rounded-lg border border-slate-400/18 bg-[#182234]/85 p-3">
        <div className="text-[11px] font-bold text-white">
          IEC 60364-5-52 Compact Clustering Proof
        </div>
        <div className="text-[10px] text-slate-400">
          Al Dyar 493.2 kWp · 3-Phase 400V XLPE Al @ 60 °C (&lt;= 3.0% ΔV limit)
        </div>

        {/* Before: Naive Scattered Baseline */}
        <div className="mt-2.5 rounded-lg border border-red-500/30 border-l-[3px] border-l-red-500 bg-red-500/8 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">
              Before · {naive.label}
            </span>
            <span className="font-mono text-[10px] font-bold text-red-300">IEC FAIL</span>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[10.5px]">
            <div>
              <span className="text-slate-400">Pool: </span>
              <span className="font-mono text-slate-200">{naive.hosts}</span>
            </div>
            <div>
              <span className="text-slate-400">Conductor: </span>
              <span className="font-mono text-slate-200">{naive.conductorM}</span>
            </div>
            <div>
              <span className="text-slate-400">Trench: </span>
              <span className="font-mono text-slate-200">{naive.trenchM}</span>
            </div>
            <div>
              <span className="text-slate-400">Cable: </span>
              <span className="font-mono text-slate-200">{naive.cableSpec}</span>
            </div>
            <div>
              <span className="text-slate-400">Max ΔV: </span>
              <span className="font-mono font-semibold text-red-300">{naive.maxVdrop}</span>
            </div>
            <div>
              <span className="text-slate-400">I²R Loss: </span>
              <span className="font-mono text-slate-200">{naive.i2rLoss}</span>
            </div>
          </div>
          <div className="mt-1.5 border-t border-red-500/20 pt-1.5 flex items-center justify-between text-[11px]">
            <span className="text-slate-300">Cabling &amp; Civil CAPEX</span>
            <span className="font-mono font-bold text-red-300">{naive.totalCostEgp}</span>
          </div>
        </div>

        {/* After: Compact Optimum */}
        <div className="mt-2.5 rounded-lg border border-emerald-500/30 border-l-[3px] border-l-emerald-500 bg-emerald-500/8 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              After · {compact.label}
            </span>
            <span className="font-mono text-[10px] font-bold text-emerald-300">ALL 26 PASS</span>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[10.5px]">
            <div>
              <span className="text-slate-400">Pool: </span>
              <span className="font-mono text-slate-100">{compact.hosts}</span>
            </div>
            <div>
              <span className="text-slate-400">Conductor: </span>
              <span className="font-mono text-emerald-300">{compact.conductorM}</span>
            </div>
            <div>
              <span className="text-slate-400">Trench: </span>
              <span className="font-mono text-slate-100">{compact.trenchM}</span>
            </div>
            <div>
              <span className="text-slate-400">Cable: </span>
              <span className="font-mono text-slate-100">{compact.cableSpec}</span>
            </div>
            <div>
              <span className="text-slate-400">Max ΔV: </span>
              <span className="font-mono font-semibold text-emerald-300">{compact.maxVdrop}</span>
            </div>
            <div>
              <span className="text-slate-400">I²R Loss: </span>
              <span className="font-mono text-emerald-300">{compact.i2rLoss}</span>
            </div>
          </div>
          <div className="mt-1.5 border-t border-emerald-500/20 pt-1.5 flex items-center justify-between text-[11px]">
            <span className="text-slate-200">Cabling &amp; Civil CAPEX</span>
            <span className="font-mono font-bold text-emerald-300">1,298,795 EGP (-89.6%)</span>
          </div>
          <div className="mt-0.5 text-right font-mono text-[10px] text-emerald-400">
            Saves 11.19M EGP vs scattered baseline
          </div>
        </div>
      </section>

      {/* Constrained Weber Hub Telemetry Table */}
      <section className="rounded-lg border border-slate-400/18 bg-[#182234]/85 p-3">
        <div className="text-[11px] font-bold text-white">
          Constrained Weber Hub Siting Telemetry
        </div>
        <div className="text-[10px] text-slate-400">
          Unconstrained geometric centroids REJECTED across all 3 scales (hit building footprints, 24.4–30.9 m off-road)
        </div>

        <div className="mt-2.5 space-y-2">
          {WEBER_HUB_TELEMETRY.map((row) => {
            const isHighlighted = activeScenarioKey === row.key;
            return (
              <div
                key={row.key}
                className={`rounded-lg border p-2.5 transition-colors ${
                  isHighlighted
                    ? 'border-amber-500/50 bg-amber-500/8'
                    : 'border-slate-700/70 bg-slate-900/65'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-white">{row.scale}</span>
                  <span className="font-mono text-[10px] font-semibold text-emerald-400">
                    CONSTRAINED HUB · {row.status}
                  </span>
                </div>
                <div className="mt-1 text-[10px] text-red-400/90 font-mono">
                  Unconstrained: {row.unconstrainedStatus} · {row.unconstrainedRoadOffset}
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-slate-800 pt-1.5 font-mono tabular-nums text-[10.5px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Road Setback</span>
                    <span className="text-emerald-300">{row.constrainedRoadSetback}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Edge Clear.</span>
                    <span className="text-white">{row.polygonClearance}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">DEM Elev.</span>
                    <span className="text-slate-200">{row.demElevM}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Slope</span>
                    <span className="text-emerald-300">{row.demSlopeDeg}</span>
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
