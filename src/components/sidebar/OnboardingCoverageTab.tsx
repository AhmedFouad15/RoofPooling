import React from 'react';
import { EEHC_CAPMAS_TIERS, type ConsumptionTierOption } from '../../data/verifiedRole2Data';
import type { UserRole } from '../../types/geospatial';
import { InfoTooltip } from '../InfoTooltip';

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

  // Exact Role 2 coverage formulas preserved
  const estimatedCoveragePct = isSingleHome
    ? Math.min(51.3, Math.round(rawSolarRatio * 65.1 * 10) / 10)
    : Math.min(85, Math.round(rawSolarRatio * 65.1 * 10) / 10);

  const coveredKwhYr = Math.round(totalDemandKwh * (estimatedCoveragePct / 100));
  const annualResidentSavingsEgp = Math.round(coveredKwhYr * 2.79 * 0.2);
  const co2AvoidedTonsYr = (coveredKwhYr * 0.55) / 1000;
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
    <div className="flex flex-col gap-4">
      {/* Live Coverage Summary */}
      <section className="rounded-lg border border-[#D4E6DC] bg-[#F3F8F5] p-3.5 dark:border-[#1F4A33] dark:bg-[#132A1E]">
        <div className="flex items-baseline justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#14532D] dark:text-[#4ADE80] flex items-center">
              <span>Share of Electricity Covered by Solar</span>
              <InfoTooltip term="scr" size={11} />
            </div>
            <div className="mt-0.5 truncate text-[11px] text-[#4A5D55] dark:text-[#B8C9C0]">
              {availableSolarSourceLabel}
            </div>
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#14532D] shrink-0 dark:text-[#4ADE80]">
            {estimatedCoveragePct.toFixed(1)}%
          </div>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#DCE9E1] dark:bg-[#1C3B2B]">
          <div
            className="h-full rounded-full bg-[#14532D] transition-all duration-300 dark:bg-[#22C55E]"
            style={{ width: `${Math.min(100, Math.max(2, estimatedCoveragePct))}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between font-mono tabular-nums text-[10px] text-[#5B6E66] dark:text-[#8DA398]">
          <span>
            Solar Supply:{' '}
            <span className="font-semibold text-[#111C18] dark:text-[#EDF3F0]">
              {Math.round(availableSolarKwh).toLocaleString()} kWh/yr
            </span>
          </span>
          <span>
            Total Demand:{' '}
            <span className="font-semibold text-[#111C18] dark:text-[#EDF3F0]">
              {Math.round(totalDemandKwh).toLocaleString()} kWh/yr
            </span>
          </span>
        </div>

        <p className="mt-2.5 border-t border-[#D4E6DC] pt-2 text-[10.5px] leading-relaxed text-[#4A5D55] dark:border-[#1F4A33] dark:text-[#B8C9C0]">
          {isSingleHome
            ? 'For one home, solar panels plus the shared evening battery cover up to 51.3% of yearly power use; the grid supplies the rest.'
            : 'The shared solar and battery pool covers daytime and evening peak hours (up to 85% max), while the grid covers late-night hours.'}
        </p>
      </section>

      {/* Output KPI Grid */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3 py-2.5 dark:border-[#1F3029] dark:bg-[#14211C]">
          <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398]">
            Est. Annual Demand
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-[12.5px] font-semibold text-[#111C18] dark:text-[#EDF3F0]">
            {Math.round(totalDemandKwh).toLocaleString()} kWh/yr
          </div>
          <div className="font-mono tabular-nums text-[10px] text-[#6B7D75] dark:text-[#8DA398]">
            {Math.round(monthlyAvgKwh).toLocaleString()} kWh/mo avg
          </div>
        </div>
        <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3 py-2.5 dark:border-[#1F3029] dark:bg-[#14211C]">
          <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398]">
            Clean Energy Covered
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-[12.5px] font-semibold text-[#14532D] dark:text-[#4ADE80]">
            {coveredKwhYr.toLocaleString()} kWh/yr
          </div>
          <div className="font-mono tabular-nums text-[10px] text-[#6B7D75] dark:text-[#8DA398]">
            {Math.round(coveredKwhYr / 12).toLocaleString()} kWh/mo clean
          </div>
        </div>
        <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3 py-2.5 dark:border-[#1F3029] dark:bg-[#14211C]">
          <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398]">
            Resident Savings (-20%)
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-[12.5px] font-semibold text-[#14532D] dark:text-[#4ADE80]">
            {annualResidentSavingsEgp.toLocaleString()} EGP/yr
          </div>
          <div className="font-mono tabular-nums text-[10px] text-[#6B7D75] dark:text-[#8DA398]">
            0 EGP upfront CAPEX
          </div>
        </div>
        <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3 py-2.5 dark:border-[#1F3029] dark:bg-[#14211C]">
          <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398]">
            CO2 Avoided
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-[12.5px] font-semibold text-[#14532D] dark:text-[#4ADE80]">
            {co2AvoidedTonsYr.toFixed(1)} tons/yr
          </div>
          <div className="font-mono tabular-nums text-[10px] text-[#6B7D75] dark:text-[#8DA398]">
            @ 0.55 kg CO2/kWh
          </div>
        </div>
      </div>

      {/* Role-Specific Impact Note */}
      {activeRole === 'compound_rep' && (
        <div className="rounded-lg border border-[#D4E6DC] bg-[#F3F8F5] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#2C3E36] dark:border-[#1F4A33] dark:bg-[#132A1E] dark:text-[#B8C9C0]">
          <span className="font-semibold text-[#14532D] dark:text-[#4ADE80] inline-flex items-center">
            <span>Roof Host Bill Credits (+10%)</span>
            <InfoTooltip term="ppaCredit" size={11} />
            <span>:&nbsp;</span>
          </span>
          <span className="font-mono tabular-nums font-semibold text-[#111C18] dark:text-[#EDF3F0]">
            {hostLeaseCreditsEgp.toLocaleString()} EGP/yr
          </span>{' '}
          shared across the 26 solar-panel roofs with zero upkeep for the HOA.
        </div>
      )}

      {activeRole === 'developer' && (
        <div className="rounded-lg border border-[#E6ECE9] bg-white px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#2C3E36] dark:border-[#1F3029] dark:bg-[#101A16] dark:text-[#B8C9C0]">
          <span className="font-semibold text-[#B45309] dark:text-[#FBBF24] inline-flex items-center">
            <span>Transformer Relief</span>
            <InfoTooltip term="transformerRelief" size={11} />
            <span>:&nbsp;</span>
          </span>
          <span className="font-mono tabular-nums font-semibold text-[#111C18] dark:text-[#EDF3F0]">
            -25.1% (-111.6 kW)
          </span>{' '}
          lower evening peak load plus{' '}
          <span className="font-mono tabular-nums font-semibold text-[#14532D] dark:text-[#4ADE80]">2.95 hrs</span>{' '}
          of backup power during outages.
        </div>
      )}

      {/* Occupancy & Demand Inputs */}
      <section className="rounded-lg border border-[#E6ECE9] bg-white p-3.5 space-y-3.5 dark:border-[#1F3029] dark:bg-[#101A16]">
        <div className="text-[12px] font-semibold text-[#111C18] dark:text-[#EDF3F0]">
          Household &amp; Power Use Settings
        </div>

        {/* 1. Number of Properties */}
        <div>
          <div className="flex items-center justify-between text-[11.5px]">
            <label htmlFor="num-props-input" className="font-medium text-[#3C4F47] dark:text-[#B8C9C0]">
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
              className="w-20 rounded-md border border-[#D4DDD8] bg-[#F7F9F8] px-2 py-0.5 text-right font-mono tabular-nums text-xs font-semibold text-[#111C18] outline-none focus:border-[#14532D] dark:border-[#293E35] dark:bg-[#14211C] dark:text-[#EDF3F0] dark:focus:border-[#4ADE80]"
            />
          </div>
          <input
            type="range"
            min={1}
            max={maxProperties}
            step={1}
            value={state.numProperties}
            onChange={(e) => onChangeState({ ...state, numProperties: Number(e.target.value) })}
            className="rp-slider mt-2 w-full"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {quickPresets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onChangeState({ ...state, numProperties: p.val })}
                className={`rounded-md border px-2 py-1 font-mono text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  state.numProperties === p.val
                    ? 'border-[#14532D] bg-[#14532D] text-white dark:border-[#22C55E] dark:bg-[#22C55E] dark:text-[#04140A]'
                    : 'border-[#DCE3DF] bg-[#F7F9F8] text-[#4A5D55] hover:border-[#14532D]/40 hover:text-[#111C18] dark:border-[#293E35] dark:bg-[#14211C] dark:text-[#8DA398] dark:hover:border-[#4ADE80]/40 dark:hover:text-[#EDF3F0]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Bill Override Toggle */}
        <div className="border-t border-[#E6ECE9] pt-3 dark:border-[#1F3029]">
          <label className="flex items-center justify-between text-[11.5px] text-[#2C3E36] cursor-pointer dark:text-[#B8C9C0]">
            <span className="font-medium">Use known monthly bill (EGP)</span>
            <input
              type="checkbox"
              checked={state.useBillOverride}
              onChange={(e) =>
                onChangeState({ ...state, useBillOverride: e.target.checked })
              }
              className="h-3.5 w-3.5 accent-[#14532D] dark:accent-[#22C55E] cursor-pointer"
            />
          </label>
        </div>

        {state.useBillOverride ? (
          <div className="space-y-2.5 border-t border-[#E6ECE9] pt-3 dark:border-[#1F3029]">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="text-[#4A5D55] dark:text-[#B8C9C0]">Monthly Bill per Property</span>
              <span className="font-mono tabular-nums font-semibold text-[#111C18] dark:text-[#EDF3F0]">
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
              <span className="text-[10.5px] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
                <span>Electricity Rate</span>
                <InfoTooltip term="egypteraCircular" size={11} />
              </span>
              <div className="flex gap-1.5">
                {([2.74, 2.79] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onChangeState({ ...state, overrideTariff: t })}
                    className={`rounded-md border px-2 py-1 font-mono text-[10px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      state.overrideTariff === t
                        ? 'border-[#14532D] bg-[#ECF4EF] text-[#14532D] dark:border-[#22C55E] dark:bg-[#132A1E] dark:text-[#4ADE80]'
                        : 'border-[#DCE3DF] bg-[#F7F9F8] text-[#5B6E66] dark:border-[#293E35] dark:bg-[#14211C] dark:text-[#8DA398]'
                    }`}
                  >
                    {t === 2.74 ? 'Res. T7 (2.74)' : 'Comm. (2.79)'}
                  </button>
                ))}
              </div>
            </div>
            <div className="font-mono tabular-nums text-[10.5px] text-[#14532D] dark:text-[#4ADE80]">
              Converted: {demandPerHomeYr.toLocaleString()} kWh/yr per property
            </div>
          </div>
        ) : (
          <>
            {/* Residents per Property */}
            <div>
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="font-medium text-[#3C4F47] dark:text-[#B8C9C0]">
                  Residents per Property{' '}
                  <span className="font-mono text-[10px] text-[#14532D] dark:text-[#4ADE80]">(CAPMAS: 4.18)</span>
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#111C18] dark:text-[#EDF3F0]">
                  {state.residentsPerProperty}{' '}
                  {state.residentsPerProperty === 1 ? 'person' : 'people'}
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
                className="rp-slider mt-2 w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[9.5px] text-[#7A8B84] dark:text-[#8DA398]">
                <span>1</span>
                <span>4 (Default)</span>
                <span>7</span>
                <span>10</span>
              </div>
            </div>

            {/* Egyptian Consumption Tier */}
            <div className="space-y-1.5 border-t border-[#E6ECE9] pt-3 dark:border-[#1F3029]">
              <div className="text-[11px] font-semibold text-[#3C4F47] dark:text-[#B8C9C0]">
                Egyptian Consumption Tier
              </div>
              {EEHC_CAPMAS_TIERS.map((tier) => {
                const selected = state.tierId === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => onChangeState({ ...state, tierId: tier.id })}
                    className={`w-full rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#14532D] bg-[#F3F8F5] dark:border-[#22C55E] dark:bg-[#132A1E]'
                        : 'border-[#E6ECE9] bg-[#F7F9F8] hover:border-[#C7D3CD] dark:border-[#1F3029] dark:bg-[#14211C] dark:hover:border-[#293E35]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-semibold text-[#111C18] dark:text-[#EDF3F0]">
                        {tier.label}
                        {tier.recommended ? (
                          <span className="ml-1.5 font-mono text-[9.5px] font-medium text-[#14532D] dark:text-[#4ADE80]">
                            · Recommended
                          </span>
                        ) : null}
                      </span>
                      <span className="font-mono tabular-nums text-[10.5px] font-semibold text-[#14532D] whitespace-nowrap dark:text-[#4ADE80]">
                        {tier.kwhPerPersonYr.toLocaleString()} kWh/p/yr
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#5B6E66] dark:text-[#8DA398]">{tier.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Official Benchmark Footnote */}
      <div className="border-t border-[#E6ECE9] pt-2.5 text-[10px] leading-relaxed text-[#6B7D75] dark:border-[#1F3029] dark:text-[#8DA398]">
        <span className="font-semibold text-[#3C4F47] dark:text-[#B8C9C0]">Reference Data:</span> Based on
        official Egypt electricity statistics (604 kWh/person/yr national average), CAPMAS household size
        (4.18 people/home), and New Cairo compound usage (~2,000 kWh/person/yr).
      </div>
    </div>
  );
};
