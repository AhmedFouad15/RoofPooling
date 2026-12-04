import React from 'react';
import { EEHC_CAPMAS_TIERS, type ConsumptionTierOption } from '../../data/verifiedRole2Data';
import type { UserRole } from '../../types/geospatial';

export interface OnboardingState {
  numProperties: number;
  residentsPerProperty: number;
  tierId: ConsumptionTierOption['id'];
  useBillOverride: boolean;
  monthlyBillEgp: number;
  overrideTariff: 2.74 | 2.79;
}

interface OnboardingCoverageTabProps {
  state: OnboardingState;
  onChangeState: (next: OnboardingState) => void;
  availableSolarKwh: number;
  availableSolarSourceLabel: string;
  activeRole: UserRole;
  maxProperties?: number;
}

export function computeAnnualDemandPerHome(state: OnboardingState): number {
  if (state.useBillOverride) {
    return Math.round((state.monthlyBillEgp / state.overrideTariff) * 12);
  }
  const tier =
    EEHC_CAPMAS_TIERS.find((t) => t.id === state.tierId) || EEHC_CAPMAS_TIERS[2];
  return state.residentsPerProperty * tier.kwhPerPersonYr;
}

export const OnboardingCoverageTab: React.FC<OnboardingCoverageTabProps> = ({
  state,
  onChangeState,
  availableSolarKwh,
  availableSolarSourceLabel,
  activeRole,
  maxProperties = 894,
}) => {
  const demandPerHomeYr = computeAnnualDemandPerHome(state);
  const totalDemandKwh = Math.max(1, state.numProperties * demandPerHomeYr);
  const monthlyAvgKwh = totalDemandKwh / 12;

  const rawSolarRatio = availableSolarKwh / totalDemandKwh;
  const isSingleHome = state.numProperties === 1;

  // Exact Role 2 coverage formulas:
  // Single property joining pool => 51.3% direct daytime solar + evening BESS SSR, capped against pool supply
  // Multi-home / compound / EPC => min(85, round(raw_solar_ratio * 65.1, 1))
  const estimatedCoveragePct = isSingleHome
    ? Math.min(51.3, Math.round(rawSolarRatio * 65.1 * 10) / 10)
    : Math.min(85, Math.round(rawSolarRatio * 65.1 * 10) / 10);

  const coveredKwhYr = Math.round(totalDemandKwh * (estimatedCoveragePct / 100));
  const annualResidentSavingsEgp = Math.round(coveredKwhYr * 2.79 * 0.2);
  const co2AvoidedTonsYr = (coveredKwhYr * 0.55) / 1000;
  // +10% gross PPA lease credit shared among sunny host roofs
  const hostLeaseCreditsEgp = Math.round(coveredKwhYr * 2.79 * 0.8 * 0.1);

  const quickPresets =
    activeRole === 'compound_rep'
      ? [
          { label: '1 Home', val: 1 },
          { label: '90 (Ph-1)', val: 90 },
          { label: '100 Homes', val: 100 },
          { label: '250 Homes', val: 250 },
        ]
      : [
          { label: '1 Home', val: 1 },
          { label: '10 Units', val: 10 },
          { label: '90 (Ph-1)', val: 90 },
          { label: '150 Units', val: 150 },
        ];

  return (
    <div className="flex flex-col gap-3">
      {/* Live Coverage Progress Card */}
      <section className="rounded-lg border border-emerald-500/35 bg-[#132234]/95 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              Estimated Direct Clean Coverage
            </div>
            <div className="text-[10.5px] text-slate-400">{availableSolarSourceLabel}</div>
          </div>
          <div className="font-mono tabular-nums text-2xl font-extrabold text-emerald-400">
            {estimatedCoveragePct.toFixed(1)}%
          </div>
        </div>

        {/* Horizontal Progress Bar */}
        <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-900/90 border border-slate-700/60">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(2, estimatedCoveragePct))}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between font-mono text-[9.5px] text-slate-400">
          <span>
            Pool Supply: <span className="text-slate-200">{Math.round(availableSolarKwh).toLocaleString()} kWh/yr</span>
          </span>
          <span>
            Demand: <span className="text-slate-200">{Math.round(totalDemandKwh).toLocaleString()} kWh/yr</span>
          </span>
        </div>

        <p className="mt-2 rounded bg-slate-900/80 border border-slate-800 px-2 py-1.5 text-[10px] leading-relaxed text-slate-400">
          {isSingleHome
            ? 'Single-home join applies Role 2 verified 8,760h Water-Filling LFP self-sufficiency (51.3% direct solar + evening battery; 65.1% solar utilization).'
            : 'Grid backup supplies late-night hours beyond the 10%–95% LFP SOC envelope (max 85% direct Solar+BESS ceiling with Role 2 65.1% dispatch factor).'}
        </p>
      </section>

      {/* Live Output KPI Grid */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-slate-400/18 bg-[#182234]/90 px-2.5 py-2">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
            Est. Annual Demand
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-[12px] font-bold text-white">
            {Math.round(totalDemandKwh).toLocaleString()} kWh/yr
          </div>
          <div className="font-mono tabular-nums text-[9.5px] text-slate-400">
            {Math.round(monthlyAvgKwh).toLocaleString()} kWh/mo avg
          </div>
        </div>
        <div className="rounded-lg border border-slate-400/18 bg-[#182234]/90 px-2.5 py-2">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
            Clean Energy Covered
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-[12px] font-bold text-emerald-400">
            {coveredKwhYr.toLocaleString()} kWh/yr
          </div>
          <div className="font-mono tabular-nums text-[9.5px] text-slate-400">
            {Math.round(coveredKwhYr / 12).toLocaleString()} kWh/mo clean
          </div>
        </div>
        <div className="rounded-lg border border-slate-400/18 bg-[#182234]/90 px-2.5 py-2">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
            Resident Savings (-20%)
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-[12px] font-bold text-emerald-300">
            {annualResidentSavingsEgp.toLocaleString()} EGP/yr
          </div>
          <div className="font-mono tabular-nums text-[9.5px] text-slate-400">
            0 EGP upfront CAPEX
          </div>
        </div>
        <div className="rounded-lg border border-slate-400/18 bg-[#182234]/90 px-2.5 py-2">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
            CO2 Avoided
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-[12px] font-bold text-cyan-300">
            {co2AvoidedTonsYr.toFixed(1)} tons/yr
          </div>
          <div className="font-mono tabular-nums text-[9.5px] text-slate-400">
            @ 0.55 kg CO2/kWh
          </div>
        </div>
      </div>

      {/* Role-Specific Impact Callout */}
      {activeRole === 'compound_rep' && (
        <div className="rounded-lg border border-emerald-500/30 border-l-[3px] border-l-emerald-500 bg-emerald-500/8 px-3 py-2 text-[11px] text-slate-200">
          <span className="font-semibold text-emerald-400">HOA Host Lease Credits (+10% PPA): </span>
          <span className="font-mono tabular-nums font-bold text-white">
            {hostLeaseCreditsEgp.toLocaleString()} EGP/yr
          </span>{' '}
          distributed across the 26 compact Al Dyar host rooftops with zero HOA maintenance.
        </div>
      )}

      {activeRole === 'developer' && (
        <div className="rounded-lg border border-amber-500/30 border-l-[3px] border-l-amber-500 bg-amber-500/8 px-3 py-2 text-[11px] text-slate-200">
          <span className="font-semibold text-amber-400">Masterplan Transformer Relief: </span>
          <span className="font-mono tabular-nums font-bold text-white">-25.1% (-111.6 kW)</span>{' '}
          evening peak load reduction with{' '}
          <span className="font-mono tabular-nums font-bold text-cyan-300">2.95 hrs</span> critical-load
          backup autonomy.
        </div>
      )}

      {/* Onboarding Inputs Panel */}
      <section className="rounded-lg border border-slate-400/18 bg-[#182234]/85 p-3 space-y-3">
        <div className="text-[11px] font-bold text-white">
          EEHC / CAPMAS Occupancy &amp; Demand Inputs
        </div>

        {/* 1. Number of Properties / Homes */}
        <div>
          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="num-props-input" className="text-slate-300 font-medium">
              Participating Homes / Units
            </label>
            <input
              id="num-props-input"
              type="number"
              min={1}
              max={maxProperties}
              value={state.numProperties}
              onChange={(e) => {
                const v = Math.max(1, Math.min(maxProperties, Number(e.target.value) || 1));
                onChangeState({ ...state, numProperties: v });
              }}
              className="w-20 rounded border border-slate-600 bg-slate-900 px-2 py-0.5 text-right font-mono tabular-nums text-xs font-bold text-white outline-none focus:border-emerald-400"
            />
          </div>
          <input
            type="range"
            min={1}
            max={maxProperties}
            step={1}
            value={state.numProperties}
            onChange={(e) => onChangeState({ ...state, numProperties: Number(e.target.value) })}
            className="rp-slider mt-1.5 w-full"
          />
          <div className="mt-1.5 flex flex-wrap gap-1">
            {quickPresets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onChangeState({ ...state, numProperties: p.val })}
                className={`rounded border px-2 py-0.5 font-mono text-[9.5px] transition-colors cursor-pointer ${
                  state.numProperties === p.val
                    ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-700 bg-slate-900/70 text-slate-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Optional Precision Override Toggle */}
        <div className="border-t border-slate-700/60 pt-2.5">
          <label className="flex items-center justify-between text-[11px] text-slate-200 cursor-pointer">
            <span className="font-medium">I know my monthly bill (EGP)</span>
            <input
              type="checkbox"
              checked={state.useBillOverride}
              onChange={(e) =>
                onChangeState({ ...state, useBillOverride: e.target.checked })
              }
              className="h-3.5 w-3.5 accent-emerald-500 cursor-pointer"
            />
          </label>
        </div>

        {state.useBillOverride ? (
          <div className="space-y-2 rounded-lg border border-cyan-500/30 bg-cyan-500/8 p-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300">Monthly Bill per Property</span>
              <span className="font-mono tabular-nums font-bold text-white">
                {state.monthlyBillEgp.toLocaleString()} EGP/mo
              </span>
            </div>
            <input
              type="range"
              min={500}
              max={15000}
              step={100}
              value={state.monthlyBillEgp}
              onChange={(e) =>
                onChangeState({ ...state, monthlyBillEgp: Number(e.target.value) })
              }
              className="rp-slider w-full"
            />
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[10px] text-slate-400">EgyptERA Tariff</span>
              <div className="flex gap-1">
                {([2.74, 2.79] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onChangeState({ ...state, overrideTariff: t })}
                    className={`rounded border px-2 py-0.5 font-mono text-[9.5px] cursor-pointer ${
                      state.overrideTariff === t
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {t === 2.74 ? 'Res. T7 (2.74)' : 'Comm. (2.79)'}
                  </button>
                ))}
              </div>
            </div>
            <div className="font-mono text-[10px] text-cyan-300">
              Converted: {demandPerHomeYr.toLocaleString()} kWh/yr per property
            </div>
          </div>
        ) : (
          <>
            {/* 2. Residents per Property (N) */}
            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 font-medium">
                  Residents per Property{' '}
                  <span className="font-mono text-[9.5px] text-emerald-400">(CAPMAS Avg: 4.18)</span>
                </span>
                <span className="font-mono tabular-nums font-bold text-white">
                  {state.residentsPerProperty} {state.residentsPerProperty === 1 ? 'person' : 'people'}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                step={1}
                value={state.residentsPerProperty}
                onChange={(e) =>
                  onChangeState({ ...state, residentsPerProperty: Number(e.target.value) })
                }
                className="rp-slider mt-1.5 w-full"
              />
              <div className="mt-0.5 flex justify-between font-mono text-[9px] text-slate-500">
                <span>1</span>
                <span>4 (Default)</span>
                <span>7</span>
                <span>10</span>
              </div>
            </div>

            {/* 3. Egyptian Consumption Tier Selector */}
            <div className="space-y-1.5">
              <div className="text-[10.5px] font-semibold text-slate-300">
                Egyptian Consumption Tier
              </div>
              {EEHC_CAPMAS_TIERS.map((tier) => {
                const selected = state.tierId === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => onChangeState({ ...state, tierId: tier.id })}
                    className={`w-full rounded-lg border px-2.5 py-2 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-emerald-500/70 bg-emerald-500/12'
                        : 'border-slate-700/70 bg-slate-900/60 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-white">
                        {tier.label}
                        {tier.recommended ? (
                          <span className="ml-1.5 font-mono text-[9px] text-emerald-400">
                            RECOMMENDED
                          </span>
                        ) : null}
                      </span>
                      <span className="font-mono tabular-nums text-[10.5px] font-bold text-emerald-300 whitespace-nowrap">
                        {tier.kwhPerPersonYr.toLocaleString()} kWh/p/yr
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400">{tier.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Official Government Benchmark Footnote */}
      <div className="border-t border-slate-400/18 pt-2 text-[9.5px] leading-relaxed text-slate-400">
        <span className="font-semibold text-slate-300">Official Benchmarks:</span> EEHC Annual Report
        (2022/2023) residential sales <span className="font-mono text-slate-300">63,415 GWh/yr</span>{' '}
        (~38–40% of grid; <span className="font-mono text-slate-300">604 kWh/person/yr</span> national
        residential vs ~1,900–2,034 economy-wide); CAPMAS Census{' '}
        <span className="font-mono text-slate-300">4.18 persons/household</span>; New Cairo compound
        housing studies <span className="font-mono text-slate-300">113–114 kWh/m²/yr</span> (~2,000
        kWh/person/yr, Tier 6–7).
      </div>
    </div>
  );
};
