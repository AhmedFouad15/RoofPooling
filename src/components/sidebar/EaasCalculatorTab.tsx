import React, { useEffect, useMemo, useState } from 'react';
import { Check, Radio } from 'lucide-react';

const GRID_TARIFF = 2.79;
const POOL_TARIFF = 2.232; // -20% discount
const ANNUAL_ESCALATION = 0.06;

interface BillEstimateApiResponse {
  results: {
    estimated_monthly_kwh: number;
    new_monthly_bill_egp: number;
    monthly_savings_egp: number;
    annual_savings_egp: number;
    ten_year_cumulative_savings_egp: number;
  };
}

export const EaasCalculatorTab: React.FC = () => {
  const [monthlyBillEgp, setMonthlyBillEgp] = useState<number>(2500);
  const [apiEstimate, setApiEstimate] = useState<BillEstimateApiResponse['results'] | null>(null);

  const calc = useMemo(() => {
    const monthlySavings = Math.round(monthlyBillEgp * 0.2);
    const newMonthlyBill = monthlyBillEgp - monthlySavings;
    const annualSavings = monthlySavings * 12;
    const estMonthlyKwh = Math.round(monthlyBillEgp / GRID_TARIFF);

    // 10-year cumulative savings assuming 6% annual grid tariff escalation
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

  // Prefer the Role 2 backend estimate; fall back to the verified local formula when offline.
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
    <div className="flex flex-col gap-3.5">
      {/* 1. Interactive Resident Monthly Bill Slider */}
      <section className="rounded-lg border border-slate-400/18 bg-[#182234]/85 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11.5px] font-bold text-white">
              Resident EaaS Bill Calculator
            </div>
            <div className="text-[10px] text-slate-400">
              -20% clean tariff (<span className="font-mono text-slate-300">2.79 → 2.232 EGP/kWh</span>) · 0 EGP upfront
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono tabular-nums text-base font-bold text-white">
              {monthlyBillEgp.toLocaleString()} EGP
            </div>
            <div className="font-mono text-[9.5px] text-slate-400">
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
          <div className="mt-1 flex justify-between font-mono text-[9.5px] text-slate-500">
            <span>500 EGP/mo</span>
            <span>2,500 EGP</span>
            <span>5,000 EGP</span>
            <span>8,000 EGP/mo</span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-slate-700/70 bg-slate-900/75 px-2.5 py-2">
            <div className="text-[9.5px] uppercase tracking-wider text-slate-400">Upfront Hardware</div>
            <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-emerald-400">
              0 EGP
            </div>
          </div>
          <div className="rounded-lg border border-slate-700/70 bg-slate-900/75 px-2.5 py-2">
            <div className="text-[9.5px] uppercase tracking-wider text-slate-400">New Monthly Bill</div>
            <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-white">
              {display.newMonthlyBill.toLocaleString()} EGP
            </div>
          </div>
          <div className="rounded-lg border border-slate-700/70 bg-slate-900/75 px-2.5 py-2">
            <div className="text-[9.5px] uppercase tracking-wider text-slate-400">Monthly / Annual Saved</div>
            <div className="mt-0.5 font-mono tabular-nums text-[12px] font-bold text-emerald-300">
              {display.monthlySavings.toLocaleString()} / {display.annualSavings.toLocaleString()} EGP
            </div>
          </div>
          <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-2">
            <div className="text-[9.5px] uppercase tracking-wider text-emerald-300">10-Yr Cumulative (6%/yr)</div>
            <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-emerald-300">
              {display.tenYrSavings.toLocaleString()} EGP
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-700/60 pt-2 text-[9.5px]">
          <span className="flex items-center gap-1.5 font-medium text-slate-400">
            {apiEstimate ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Radio className="h-3 w-3 text-slate-500" />
            )}
            {apiEstimate ? 'Computed by Role 2 API' : 'Verified local formula'}
          </span>
          <span className="font-mono text-slate-500">
            {apiEstimate ? 'POST /api/role2/bill-estimate' : '2.79 EGP/kWh · 20% EaaS discount'}
          </span>
        </div>
      </section>

      {/* 2. 3-Way EaaS Value Split Diagram (Al Dyar 493.2 kWp / 490 kWh) */}
      <section className="rounded-lg border border-slate-400/18 bg-[#182234]/85 p-3.5">
        <div className="text-[11.5px] font-bold text-white">
          3-Way EaaS Value Split (Al Dyar 493.2 kWp / 490 kWh)
        </div>
        <div className="text-[10px] text-slate-400">
          Aligned zero-CAPEX structure across residents, sunny roof hosts, and SPV equity
        </div>

        {/* Visual Flow Bar */}
        <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-900">
          <div className="h-full bg-blue-500" style={{ width: '38%' }} title="Residents -20% Savings" />
          <div className="h-full bg-emerald-500" style={{ width: '17%' }} title="26 Roof Hosts +10% Credit" />
          <div className="h-full bg-amber-500" style={{ width: '45%' }} title="EaaS SPV Investor 16.93% IRR" />
        </div>

        <div className="mt-3 space-y-2.5">
          {/* Stakeholder 1: Participating Residents */}
          <div className="rounded-lg border border-blue-500/30 border-l-[3px] border-l-blue-500 bg-blue-500/8 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold text-blue-300">
                1. Participating Residents (Off-Takers)
              </span>
              <span className="font-mono text-[11px] font-bold text-white">-20% Bill</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-300">
              <span className="font-mono tabular-nums text-blue-200">516,443 EGP/yr</span> compound savings ·{' '}
              <span className="font-mono">0 EGP</span> upfront ·{' '}
              <span className="font-mono">{POOL_TARIFF} EGP/kWh</span> pooled rate
            </div>
          </div>

          {/* Stakeholder 2: 26 Sunny Roof Hosts */}
          <div className="rounded-lg border border-emerald-500/30 border-l-[3px] border-l-emerald-500 bg-emerald-500/8 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold text-emerald-300">
                2. 26 Sunny Roof Hosts (Compact Cluster)
              </span>
              <span className="font-mono text-[11px] font-bold text-white">+10% PPA Credit</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-300">
              Passive gross PPA credit on clean roof lease · Zero maintenance, cleaning, or inverter liability
            </div>
          </div>

          {/* Stakeholder 3: EaaS SPV Investor */}
          <div className="rounded-lg border border-amber-500/30 border-l-[3px] border-l-amber-500 bg-amber-500/8 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold text-amber-300">
                3. EaaS SPV Investor
              </span>
              <span className="font-mono text-[11px] font-bold text-emerald-300">16.93% IRR</span>
            </div>
            <div className="mt-1 space-y-0.5 text-[11px] text-slate-300">
              <div>
                CAPEX:{' '}
                <span className="font-mono tabular-nums text-white">14,575,195 EGP ($269,911)</span> · Payback:{' '}
                <span className="font-mono tabular-nums text-emerald-300">6.62 yrs</span>
              </div>
              <div className="text-[10.5px] text-slate-400">
                Conservative Phase-1 zero-export IRR:{' '}
                <span className="font-mono text-amber-300">9.86%</span> ·{' '}
                <span className="font-mono text-slate-200">&lt; 500 kW</span> EgyptERA Circular 3/2023 exempt
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
