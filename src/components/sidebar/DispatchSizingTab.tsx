import React, { useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  THERMAL_COMPARISON,
  VERIFIED_24H_PROFILES,
  VERIFIED_BESS_SWEEP,
} from '../../data/verifiedRole2Data';

export const DispatchSizingTab: React.FC = () => {
  const [season, setSeason] = useState<'summer' | 'winter'>('summer');
  // Default index 5 => 490 kWh Pareto Knee
  const [sweepIdx, setSweepIdx] = useState<number>(5);
  const [coolingMode, setCoolingMode] = useState<'liquid' | 'air'>('liquid');

  const profile = VERIFIED_24H_PROFILES[season];
  const sweepPoint = VERIFIED_BESS_SWEEP[sweepIdx];
  const thermal = THERMAL_COMPARISON[coolingMode];

  return (
    <div className="flex flex-col gap-3.5">
      {/* 1. 24-Hour Smart Water-Filling EMS Chart */}
      <section className="rounded-lg border border-slate-400/18 bg-[#182234]/85 p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold text-white">
              24-Hour Smart Water-Filling EMS
            </div>
            <div className="text-[10px] text-slate-400">
              Al Dyar 493.2 kWp / 490 kWh · Flat cap:{' '}
              <span className="font-mono tabular-nums text-red-400">
                {profile.peakCapKw} kW
              </span>{' '}
              (17:00–23:00)
            </div>
          </div>
          <div className="flex rounded-md border border-slate-700 bg-slate-900/90 p-0.5 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => setSeason('summer')}
              className={`rounded px-2 py-1 transition-colors cursor-pointer ${
                season === 'summer'
                  ? 'bg-amber-500/25 text-amber-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Summer (July)
            </button>
            <button
              type="button"
              onClick={() => setSeason('winter')}
              className={`rounded px-2 py-1 transition-colors cursor-pointer ${
                season === 'winter'
                  ? 'bg-cyan-500/25 text-cyan-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Winter (Dec 21)
            </button>
          </div>
        </div>

        <div className="mt-2.5 h-[190px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={profile.rows} margin={{ top: 6, right: 2, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="rgba(148,163,184,0.1)" strokeDasharray="3 3" />
              <XAxis
                dataKey="hourNum"
                tick={{ fill: '#94A3B8', fontSize: 9.5 }}
                tickFormatter={(h) => `${h}h`}
                interval={3}
                stroke="#334155"
              />
              <YAxis
                yAxisId="kw"
                tick={{ fill: '#94A3B8', fontSize: 9.5 }}
                stroke="#334155"
                domain={[0, season === 'summer' ? 420 : 300]}
              />
              <YAxis
                yAxisId="soc"
                orientation="right"
                tick={{ fill: '#34D399', fontSize: 9.5 }}
                stroke="#334155"
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                width={32}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(11,17,27,0.96)',
                  border: '1px solid rgba(148,163,184,0.25)',
                  borderRadius: 8,
                  fontSize: 10.5,
                  fontFamily: 'JetBrains Mono, monospace',
                }}
                labelFormatter={(h) => `${String(h).padStart(2, '0')}:00 EET`}
              />
              <Bar yAxisId="kw" dataKey="bess_chg_kw" name="BESS Chg (kW)" fill="#10B981" fillOpacity={0.45} barSize={6} />
              <Bar yAxisId="kw" dataKey="bess_dis_kw" name="BESS Dis (kW)" fill="#06B6D4" fillOpacity={0.6} barSize={6} />
              <Line yAxisId="kw" type="monotone" dataKey="pv_kw" name="PV Gen (kW)" stroke="#F59E0B" strokeWidth={2} dot={false} />
              <Line yAxisId="kw" type="monotone" dataKey="load_kw" name="Load (kW)" stroke="#94A3B8" strokeWidth={1.6} strokeDasharray="4 3" dot={false} />
              <Line yAxisId="kw" type="monotone" dataKey="grid_import_kw" name="Grid Import (kW)" stroke="#EF4444" strokeWidth={2} dot={false} />
              <Line yAxisId="soc" type="monotone" dataKey="soc_pct" name="SoC (%)" stroke="#34D399" strokeWidth={1.6} strokeDasharray="2 2" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Compact Chart Legend */}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9.5px] text-slate-400">
          <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-amber-400 inline-block" />PV</span>
          <span className="flex items-center gap-1"><span className="h-0.5 w-3 border-t border-dashed border-slate-400 inline-block" />Load</span>
          <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-red-500 inline-block" />Grid Cap</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-[2px] bg-emerald-500/70 inline-block" />Chg</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-[2px] bg-cyan-500/80 inline-block" />Dis</span>
          <span className="flex items-center gap-1"><span className="h-0.5 w-3 border-t border-dotted border-emerald-400 inline-block" />SoC %</span>
        </div>

        {/* Conservation Residual Badge */}
        <div className="mt-2 rounded border border-emerald-500/25 bg-emerald-500/8 px-2.5 py-1.5 font-mono text-[10px] text-emerald-300">
          0.0 kWh AC &amp; DC Conservation Residual | 92% LFP RT Eff. | 308.5 DC EFC/yr
        </div>
      </section>

      {/* 2. Interactive BESS Sizing Slider (0 – 1,000 kWh) */}
      <section className="rounded-lg border border-slate-400/18 bg-[#182234]/85 p-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-white">
              BESS Sizing Pareto Sweep (0–1,000 kWh)
            </div>
            <div className="text-[10px] text-slate-400">
              {sweepPoint.bess_kwh === 490
                ? 'Optimal 490 kWh Pareto Knee selected'
                : 'Drag to compare SCR, Peak Shave & IRR'}
            </div>
          </div>
          <div className="font-mono tabular-nums text-sm font-bold text-amber-400">
            {sweepPoint.bess_kwh} kWh
          </div>
        </div>

        <div className="mt-2.5">
          <input
            type="range"
            min={0}
            max={VERIFIED_BESS_SWEEP.length - 1}
            step={1}
            value={sweepIdx}
            onChange={(e) => setSweepIdx(Number(e.target.value))}
            aria-label="Select BESS capacity in kWh"
            className="rp-slider rp-slider-amber w-full"
          />
          <div className="mt-1 flex justify-between font-mono text-[9px] text-slate-500">
            <span>0</span>
            <span>200</span>
            <span className="font-semibold text-amber-400">490 Knee</span>
            <span>750</span>
            <span>1,000 kWh</span>
          </div>
        </div>

        {/* Live Sweep KPI Readout */}
        <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
          <div className="rounded border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5">
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Self-Consumption (SCR)</div>
            <div className="font-mono tabular-nums font-semibold text-emerald-400">
              {sweepPoint.scr_pct.toFixed(2)}%
            </div>
          </div>
          <div className="rounded border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5">
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Peak Shave</div>
            <div className="font-mono tabular-nums font-semibold text-amber-300">
              -{sweepPoint.peak_kw_shave_pct.toFixed(1)}% (-{sweepPoint.peak_kw_shaved.toFixed(1)} kW)
            </div>
          </div>
          <div className="rounded border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5">
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Backup @ 135.4 kW</div>
            <div className="font-mono tabular-nums font-semibold text-cyan-300">
              {sweepPoint.backup_autonomy_hrs.toFixed(2)} hrs
            </div>
          </div>
          <div className="rounded border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5">
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Full EaaS IRR / Payback</div>
            <div className="font-mono tabular-nums font-semibold text-emerald-300">
              {sweepPoint.full_irr.toFixed(2)}% · {sweepPoint.full_pb.toFixed(2)} yrs
            </div>
          </div>
          <div className="col-span-2 flex items-center justify-between rounded border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5">
            <span className="text-[9.5px] uppercase tracking-wider text-slate-400">
              Total CAPEX (incl. 1.30M EGP IEC cables)
            </span>
            <span className="font-mono tabular-nums font-semibold text-white">
              {sweepPoint.total_capex_egp.toLocaleString()} EGP
            </span>
          </div>
        </div>

        {/* Mini Pareto Curve showing Peak Shave saturating > 490 kWh */}
        <div className="mt-2.5 h-[110px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={VERIFIED_BESS_SWEEP} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
              <CartesianGrid stroke="rgba(148,163,184,0.1)" strokeDasharray="3 3" />
              <XAxis
                dataKey="bess_kwh"
                tick={{ fill: '#94A3B8', fontSize: 9 }}
                stroke="#334155"
              />
              <YAxis
                tick={{ fill: '#94A3B8', fontSize: 9 }}
                stroke="#334155"
                domain={[0, 30]}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(11,17,27,0.96)',
                  border: '1px solid rgba(148,163,184,0.25)',
                  borderRadius: 8,
                  fontSize: 10,
                  fontFamily: 'JetBrains Mono, monospace',
                }}
                labelFormatter={(v) => `${v} kWh BESS`}
              />
              <ReferenceLine x={sweepPoint.bess_kwh} stroke="#F59E0B" strokeDasharray="3 3" />
              <Line
                type="monotone"
                dataKey="peak_kw_shave_pct"
                name="Peak Shave %"
                stroke="#F59E0B"
                strokeWidth={2}
                dot={{ r: 2.5, fill: '#F59E0B' }}
              />
              <Line
                type="monotone"
                dataKey="full_irr"
                name="Full IRR %"
                stroke="#10B981"
                strokeWidth={1.8}
                dot={{ r: 2, fill: '#10B981' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-1 flex items-center justify-between text-[9.5px] text-slate-400">
          <span>Amber: Peak Shave % (saturates &gt; 490 kWh)</span>
          <span>Emerald: EaaS IRR %</span>
        </div>
      </section>

      {/* 3. Track 2B Thermal Comparison Switch */}
      <section className="rounded-lg border border-slate-400/18 bg-[#182234]/85 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-bold text-white">Track 2B Thermal Envelopes</div>
          <div className="flex rounded-md border border-slate-700 bg-slate-900/90 p-0.5 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => setCoolingMode('liquid')}
              className={`rounded px-2 py-1 transition-colors cursor-pointer ${
                coolingMode === 'liquid'
                  ? 'bg-emerald-500/25 text-emerald-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Liquid-Cooled
            </button>
            <button
              type="button"
              onClick={() => setCoolingMode('air')}
              className={`rounded px-2 py-1 transition-colors cursor-pointer ${
                coolingMode === 'air'
                  ? 'bg-red-500/25 text-red-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Air-Cooled
            </button>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
          <div className="rounded border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5">
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Peak Cell Temp (&apos;23 / Ext)</div>
            <div
              className={`font-mono tabular-nums font-semibold ${
                coolingMode === 'liquid' ? 'text-emerald-300' : 'text-red-400'
              }`}
            >
              {thermal.maxTemp2023} / {coolingMode === 'liquid' ? '29.6 °C' : '54.0 °C'}
            </div>
          </div>
          <div className="rounded border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5">
            <div className="text-[9px] uppercase tracking-wider text-slate-400">BMS-Derated Hours</div>
            <div
              className={`font-mono tabular-nums font-semibold ${
                coolingMode === 'liquid' ? 'text-emerald-300' : 'text-red-400'
              }`}
            >
              {thermal.bmsDeratedHours}
            </div>
          </div>
          <div className="rounded border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5">
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Expected LFP Life</div>
            <div
              className={`font-mono tabular-nums font-semibold ${
                coolingMode === 'liquid' ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {thermal.expectedLifeYrs}
            </div>
          </div>
          <div className="rounded border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5">
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Cooling Parasitic</div>
            <div className="font-mono tabular-nums text-[10.5px] font-semibold text-slate-200">
              {thermal.chillerAuxLoad}
            </div>
          </div>
        </div>
        <p className="mt-2 text-[10.5px] leading-relaxed text-slate-400">{thermal.verdict}</p>
      </section>
    </div>
  );
};
