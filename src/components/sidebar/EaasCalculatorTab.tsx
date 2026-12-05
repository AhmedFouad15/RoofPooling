import React, { useEffect, useMemo, useState } from 'react';
import { Check, Radio } from 'lucide-react';
import type { Role2AnalyticsPayload } from '../../types/geospatial';
import { InfoTooltip } from '../InfoTooltip';

const GRID_TARIFF = 2.79;
const POOL_TARIFF = 2.232; // -20% discount
const ANNUAL_ESCALATION = 0.06;
const EGP_PER_USD = 54;

interface BillEstimateApiResponse {
  results: {
    estimated_monthly_kwh: number;
    new_monthly_bill_egp: number;
    monthly_savings_egp: number;
    annual_savings_egp: number;
    ten_year_cumulative_savings_egp: number;
  };
}

interface EaasCalculatorTabProps {
  analyticsData?: Role2AnalyticsPayload | null;
}

export const EaasCalculatorTab: React.FC<EaasCalculatorTabProps> = ({ analyticsData }) => {
  const [monthlyBillEgp, setMonthlyBillEgp] = useState<number>(2500);
  const [apiEstimate, setApiEstimate] = useState<BillEstimateApiResponse['results'] | null>(null);

  const alDyarEconomics = useMemo(() => {
    const knee = analyticsData?.bessSweep?.sweep?.find((p) => p.bess_kwh === 490);
    const capexEgp = knee?.total_capex_compact_cable_egp ?? 14554110;
    const capexUsd = Math.round(capexEgp / EGP_PER_USD);
    const fullIrr = knee?.compound_full_irr_pct ?? 16.96;
    const fullPayback = knee?.compound_full_payback_yrs ?? 6.61;
    const ph1Irr = knee?.phase1_zero_export_irr_pct ?? 9.87;
    const pvKwh = Number(
      analyticsData?.dispatch8760?.scenarios?.al_dyar_compound_liquid_cooled?.pv_annual_kwh ??
        925525
    );
    const compoundSavingsEgp = Math.round(pvKwh * GRID_TARIFF * 0.2);
    return { capexEgp, capexUsd, fullIrr, fullPayback, ph1Irr, compoundSavingsEgp };
  }, [analyticsData]);

  const calc = useMemo(() => {
    const monthlySavings = Math.round(monthlyBillEgp * 0.2);
    const newMonthlyBill = monthlyBillEgp - monthlySavings;
    const annualSavings = monthlySavings * 12;
    const estMonthlyKwh = Math.round(monthlyBillEgp / GRID_TARIFF);

    let tenYrSavings = 0;
    for (let yr = 0; yr < 10; yr++) {
      tenYrSavings += annualSavings * Math.pow(1 + ANNUAL_ESCALATION, yr);
    }

    return {
      monthlySavings,
      newMonthlyBill,
      annualSavings,
      estMonthlyKwh,
      tenYrSavings: Math.round(tenYrSavings),
    };
  }, [monthlyBillEgp]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/role2/bill-estimate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ monthlyBillEgp }),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`Bill estimate failed (${res.status})`);
        const payload = (await res.json()) as BillEstimateApiResponse;
        if (!controller.signal.aborted) setApiEstimate(payload.results);
      } catch {
        if (!controller.signal.aborted) setApiEstimate(null);
      }
    }, 250);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [monthlyBillEgp]);

  const display = apiEstimate
    ? {
        monthlySavings: Math.round(apiEstimate.monthly_savings_egp),
        newMonthlyBill: Math.round(apiEstimate.new_monthly_bill_egp),
        annualSavings: Math.round(apiEstimate.annual_savings_egp),
        estMonthlyKwh: Math.round(apiEstimate.estimated_monthly_kwh),
        tenYrSavings: Math.round(apiEstimate.ten_year_cumulative_savings_egp),
      }
    : calc;

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Resident Monthly Bill Calculator */}
      <section className="rounded-lg border border-[#E6ECE9] bg-white p-3.5 dark:border-[#1F3029] dark:bg-[#101A16]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[12px] font-semibold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
              <span>Monthly Bill Savings Calculator</span>
              <InfoTooltip term="eaas" />
            </div>
            <div className="mt-0.5 text-[10.5px] text-[#5B6E66] dark:text-[#8DA398]">
              20% cheaper rate (<span className="font-mono text-[#111C18] dark:text-[#EDF3F0]">2.79 → 2.232 EGP/kWh</span>) · 0 EGP upfront
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono tabular-nums text-base font-bold text-[#111C18] dark:text-[#EDF3F0]">
              {monthlyBillEgp.toLocaleString()} EGP
            </div>
            <div className="font-mono tabular-nums text-[10px] text-[#6B7D75] dark:text-[#8DA398]">
              ~{display.estMonthlyKwh.toLocaleString()} kWh/mo
            </div>
          </div>
        </div>

        <div className="mt-3">
          <input
            type="range"
            min={500}
            max={8000}
            step={100}
            value={monthlyBillEgp}
            onChange={(e) => setMonthlyBillEgp(Number(e.target.value))}
            aria-label="Current monthly electricity bill in EGP"
            className="rp-slider w-full"
          />
          <div className="mt-1 flex justify-between font-mono text-[9.5px] text-[#7A8B84] dark:text-[#8DA398]">
            <span>500 EGP/mo</span>
            <span>2,500 EGP</span>
            <span>5,000 EGP</span>
            <span>8,000 EGP/mo</span>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3 py-2 dark:border-[#1F3029] dark:bg-[#14211C]">
            <div className="text-[9.5px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398]">Upfront Hardware</div>
            <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-[#14532D] dark:text-[#4ADE80]">
              0 EGP
            </div>
          </div>
          <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3 py-2 dark:border-[#1F3029] dark:bg-[#14211C]">
            <div className="text-[9.5px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398]">New Monthly Bill</div>
            <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
              {display.newMonthlyBill.toLocaleString()} EGP
            </div>
          </div>
          <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3 py-2 dark:border-[#1F3029] dark:bg-[#14211C]">
            <div className="text-[9.5px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398]">Monthly / Annual Saved</div>
            <div className="mt-0.5 font-mono tabular-nums text-[12px] font-bold text-[#14532D] dark:text-[#4ADE80]">
              {display.monthlySavings.toLocaleString()} / {display.annualSavings.toLocaleString()} EGP
            </div>
          </div>
          <div className="rounded-lg border border-[#D4E6DC] bg-[#F3F8F5] px-3 py-2 dark:border-[#1F4A33] dark:bg-[#132A1E]">
            <div className="text-[9.5px] uppercase tracking-[0.06em] text-[#14532D] dark:text-[#4ADE80]">10-Yr Cumulative (6%/yr)</div>
            <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-[#14532D] dark:text-[#4ADE80]">
              {display.tenYrSavings.toLocaleString()} EGP
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E6ECE9] pt-2 text-[10px] dark:border-[#1F3029]">
          <span className="flex items-center gap-1.5 font-medium text-[#5B6E66] dark:text-[#8DA398]">
            {apiEstimate ? (
              <Check className="h-3 w-3 text-[#14532D] dark:text-[#4ADE80]" />
            ) : (
              <Radio className="h-3 w-3 text-[#7A8B84] dark:text-[#8DA398]" />
            )}
            {apiEstimate ? 'Live bill calculation' : 'Standard bill formula'}
          </span>
          <span className="font-mono text-[#7A8B84] dark:text-[#8DA398]">
            2.79 EGP/kWh · 20% off
          </span>
        </div>
      </section>

      {/* 2. How Everyone Benefits */}
      <section className="rounded-lg border border-[#E6ECE9] bg-white p-3.5 dark:border-[#1F3029] dark:bg-[#101A16]">
        <div className="text-[12px] font-semibold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
          <span>How Everyone Benefits (493.2 kWp / 490 kWh)</span>
          <InfoTooltip term="eaas" />
        </div>
        <div className="mt-0.5 text-[10.5px] text-[#5B6E66] dark:text-[#8DA398]">
          0 EGP upfront for residents and roof owners—funded by a project investor
        </div>

        {/* Visual Split Bar */}
        <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-[#E6ECE9] dark:bg-[#1F3029]">
          <div className="h-full bg-[#2563EB]" style={{ width: '38%' }} title="Residents -20% Savings" />
          <div className="h-full bg-[#14532D] dark:bg-[#22C55E]" style={{ width: '17%' }} title="26 Roof Hosts +10% Credit" />
          <div
            className="h-full bg-[#D97706]"
            style={{ width: '45%' }}
            title={`Project Investor ${alDyarEconomics.fullIrr.toFixed(2)}% IRR`}
          />
        </div>

        <div className="mt-3 divide-y divide-[#E6ECE9] dark:divide-[#1F3029]">
          {/* 1. Participating Residents */}
          <div className="py-2.5 first:pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] flex items-center">
                <span>1. Participating Residents</span>
                <InfoTooltip term="offTaker" size={11} />
              </span>
              <span className="font-mono text-[11px] font-bold text-[#111C18] dark:text-[#EDF3F0]">-20% Bill</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#4A5D55] dark:text-[#B8C9C0]">
              <span className="font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0]">
                {alDyarEconomics.compoundSavingsEgp.toLocaleString()} EGP/yr
              </span>{' '}
              saved across the compound · <span className="font-mono">0 EGP</span> upfront ·{' '}
              <span className="font-mono">{POOL_TARIFF} EGP/kWh</span> shared rate
            </p>
          </div>

          {/* 2. 26 Sunny Roof Hosts */}
          <div className="py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#14532D] dark:text-[#4ADE80] flex items-center">
                <span>2. 26 Sunny Roof Owners</span>
                <InfoTooltip term="solarHost" size={11} />
              </span>
              <span className="font-mono text-[11px] font-bold text-[#111C18] dark:text-[#EDF3F0] inline-flex items-center">
                <span>+10% Credit</span>
                <InfoTooltip term="ppaCredit" size={11} />
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#4A5D55] dark:text-[#B8C9C0]">
              Extra 10% bill credit for hosting solar panels · No cleaning, repair, or equipment costs
            </p>
          </div>

          {/* 3. Project Investor */}
          <div className="pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#B45309] dark:text-[#FBBF24] flex items-center">
                <span>3. Project Investor (SPV)</span>
                <InfoTooltip term="spv" size={11} />
              </span>
              <span className="font-mono tabular-nums text-[11px] font-bold text-[#14532D] dark:text-[#4ADE80] inline-flex items-center">
                <span>{alDyarEconomics.fullIrr.toFixed(2)}% IRR</span>
                <InfoTooltip term="irr" size={11} />
              </span>
            </div>
            <div className="mt-1 space-y-0.5 text-[11px] text-[#4A5D55] dark:text-[#B8C9C0]">
              <div>
                Upfront Cost:{' '}
                <span className="font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0]">
                  {alDyarEconomics.capexEgp.toLocaleString()} EGP (${alDyarEconomics.capexUsd.toLocaleString()})
                </span>{' '}
                · Payback:{' '}
                <span className="font-mono tabular-nums font-medium text-[#14532D] dark:text-[#4ADE80]">
                  {alDyarEconomics.fullPayback.toFixed(2)} yrs
                </span>
              </div>
              <div className="text-[10.5px] text-[#6B7D75] dark:text-[#8DA398] flex flex-wrap items-center gap-x-1">
                <span className="inline-flex items-center">
                  <span>Zero-export return:</span>
                  <InfoTooltip term="zeroExport" size={11} />
                </span>
                <span className="font-mono text-[#B45309] dark:text-[#FBBF24]">{alDyarEconomics.ph1Irr.toFixed(2)}%</span>
                <span>·</span>
                <span className="inline-flex items-center">
                  <span className="font-mono text-[#3C4F47] dark:text-[#B8C9C0]">&lt; 500 kW exempt</span>
                  <InfoTooltip term="egypteraCircular" size={11} />
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
