import React, { useMemo, useState } from 'react';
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
  type HourlyDispatchRow,
  type VerifiedSweepPoint,
} from '../../data/verifiedRole2Data';
import type { RepresentativeDay24h, Role2AnalyticsPayload } from '../../types/geospatial';
import { useTheme } from '../../lib/themeContext';
import { InfoTooltip } from '../InfoTooltip';

interface DispatchSizingTabProps {
  analyticsData?: Role2AnalyticsPayload | null;
}

function mapDayToRows(day: RepresentativeDay24h): { rows: HourlyDispatchRow[]; peakCapKw: number } {
  const rows: HourlyDispatchRow[] = day.hours_eet.map((h, i) => ({
    hour: `${String(h).padStart(2, '0')}:00`,
    hourNum: h,
    pv_kw: day.pv_kw[i] ?? 0,
    load_kw: day.load_kw[i] ?? 0,
    bess_chg_kw: day.bess_chg_kw[i] ?? 0,
    bess_dis_kw: day.bess_dis_kw[i] ?? 0,
    grid_import_kw: day.grid_import_kw[i] ?? 0,
    soc_pct: day.soc_pct[i] ?? 10,
  }));
  const eveningSlice = rows.filter((r) => r.hourNum >= 17 && r.hourNum <= 22);
  const peakCapKw =
    eveningSlice.length > 0
      ? Number(Math.max(...eveningSlice.map((r) => r.grid_import_kw)).toFixed(1))
      : 0;
  return { rows, peakCapKw };
}

export const DispatchSizingTab: React.FC<DispatchSizingTabProps> = ({ analyticsData }) => {
  const { isDark } = useTheme();
  const [season, setSeason] = useState<'summer' | 'winter'>('summer');
  const [coolingMode, setCoolingMode] = useState<'liquid' | 'air'>('liquid');

  const sweepData = useMemo<VerifiedSweepPoint[]>(() => {
    const live = analyticsData?.bessSweep?.sweep;
    if (live && live.length > 0) {
      return live.map((row) => ({
        bess_kwh: row.bess_kwh,
        scr_pct: row.scr_pct,
        ssr_pct: row.ssr_pct,
        peak_kw_shaved: row.peak_kw_shaved,
        peak_kw_shave_pct: row.peak_kw_shave_pct,
        evening_kwh_shave_pct: row.evening_kwh_shave_pct,
        backup_autonomy_hrs: row.backup_autonomy_hrs,
        efc_per_yr: row.efc_per_yr,
        total_capex_egp: row.total_capex_compact_cable_egp,
        ph1_pb: row.phase1_zero_export_payback_yrs,
        ph1_irr: row.phase1_zero_export_irr_pct,
        full_pb: row.compound_full_payback_yrs,
        full_irr: row.compound_full_irr_pct,
      }));
    }
    return VERIFIED_BESS_SWEEP;
  }, [analyticsData]);

  const defaultKneeIdx = useMemo(() => {
    const idx = sweepData.findIndex((p) => p.bess_kwh === 490);
    return idx >= 0 ? idx : Math.min(5, sweepData.length - 1);
  }, [sweepData]);

  const [sweepIdx, setSweepIdx] = useState<number>(defaultKneeIdx);
  const clampedSweepIdx = Math.min(sweepIdx, sweepData.length - 1);
  const sweepPoint = sweepData[clampedSweepIdx];

  const profile = useMemo(() => {
    const days = analyticsData?.dispatch8760?.al_dyar_representative_24h_days;
    if (season === 'summer' && days?.summer_peak_july) {
      return { label: 'Summer Peak (July)', ...mapDayToRows(days.summer_peak_july) };
    }
    const winterDay = days?.winter_solstice_dec21 || days?.winter_solstice_dec;
    if (season === 'winter' && winterDay) {
      return { label: 'Winter Solstice (Dec 21)', ...mapDayToRows(winterDay) };
    }
    return VERIFIED_24H_PROFILES[season];
  }, [analyticsData, season]);

  const thermal = useMemo(() => {
    const sc = analyticsData?.dispatch8760?.scenarios;
    const liveLiquid = sc?.al_dyar_compound_liquid_cooled;
    const liveAir = sc?.al_dyar_compound_air_cooled || sc?.al_dyar_compound_air_cooled_counterfactual;

    if (coolingMode === 'liquid' && liveLiquid) {
      const auxKwh = Number(liveLiquid.aux_cooling_kwh ?? 722.9);
      const pvKwh = Number(liveLiquid.pv_annual_kwh ?? 925524.8);
      const auxPct = pvKwh > 0 ? ((auxKwh / pvKwh) * 100).toFixed(2) : '0.08';
      return {
        ...THERMAL_COMPARISON.liquid,
        maxTemp2023: `${Number(liveLiquid.max_cell_temp_c ?? 28.6).toFixed(1)} °C`,
        maxTempExtreme: `${Number(liveLiquid.extreme_cell_temp_c ?? 29.6).toFixed(1)} °C`,
        bmsDeratedHours: `${Number(liveLiquid.bms_derated_hours ?? 0)} hrs/yr`,
        expectedLifeYrs: `${Number(liveLiquid.est_battery_life_yrs ?? 18.0).toFixed(1)} yrs`,
        chillerAuxLoad: `${auxKwh.toFixed(1)} kWh/yr (${auxPct}% of PV)`,
      };
    }

    if (coolingMode === 'air' && liveAir) {
      return {
        ...THERMAL_COMPARISON.air,
        maxTemp2023: `${Number(liveAir.max_cell_temp_c ?? 49.3).toFixed(1)} °C`,
        maxTempExtreme: `${Number(liveAir.extreme_cell_temp_c ?? 54.0).toFixed(1)} °C`,
        bmsDeratedHours: `${Number(liveAir.bms_derated_hours ?? 163)} hrs/yr`,
        expectedLifeYrs: `${Number(liveAir.est_battery_life_yrs ?? 10.1).toFixed(1)} yrs (Yr-7/14 refreshes)`,
      };
    }

    return THERMAL_COMPARISON[coolingMode];
  }, [analyticsData, coolingMode]);

  const cableCapexM = useMemo(() => {
    const liveCable = analyticsData?.cableAudit?.sites?.al_dyar_compound?.cable_audit?.total_cable_trench_capex_egp;
    const val = liveCable ?? 1277710;
    return `${(val / 1e6).toFixed(2)}M EGP`;
  }, [analyticsData]);

  const criticalLoadKw = analyticsData?.bessSweep?.critical_evening_load_kw ?? 135.4;
  const liquidSummary = analyticsData?.dispatch8760?.scenarios?.al_dyar_compound_liquid_cooled;
  const efcPerYr = Number(liquidSummary?.efc_per_yr ?? 308.5).toFixed(1);
  const residualKwh = Number(liquidSummary?.ac_balance_residual_kwh ?? 0).toFixed(1);

  const chartGridColor = isDark ? '#1F3029' : '#E6ECE9';
  const chartAxisStroke = isDark ? '#293E35' : '#CFD8D3';
  const chartTickFill = isDark ? '#8DA398' : '#5B6E66';
  const chartBrandStroke = isDark ? '#4ADE80' : '#14532D';
  const chartAmberStroke = isDark ? '#FBBF24' : '#D97706';
  const chartLoadStroke = isDark ? '#94A3B8' : '#64748B';
  const chartTooltipStyle = {
    backgroundColor: isDark ? '#101A16' : '#FFFFFF',
    border: isDark ? '1px solid #293E35' : '1px solid #DCE3DF',
    borderRadius: 8,
    fontSize: 11,
    color: isDark ? '#EDF3F0' : '#111C18',
    fontFamily: 'JetBrains Mono, monospace',
    boxShadow: isDark
      ? '0 8px 20px rgba(0,0,0,0.45)'
      : '0 8px 20px rgba(17,28,24,0.08)',
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 1. 24-Hour Smart Water-Filling EMS Chart */}
      <section className="rounded-lg border border-[#E6ECE9] bg-white p-3.5 dark:border-[#1F3029] dark:bg-[#101A16]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[12px] font-semibold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
              <span>Daily Power &amp; Battery Schedule</span>
              <InfoTooltip term="waterFillingEms" />
            </div>
            <div className="text-[10.5px] text-[#5B6E66] dark:text-[#8DA398]">
              493.2 kWp solar / 490 kWh battery · Evening grid cap:{' '}
              <span className="font-mono tabular-nums font-semibold text-[#B91C1C] dark:text-[#F87171]">
                {profile.peakCapKw} kW
              </span>{' '}
              (5 PM–11 PM)
            </div>
          </div>
          <div className="flex rounded-md border border-[#DCE3DF] bg-[#F7F9F8] p-0.5 text-[10.5px] font-medium dark:border-[#293E35] dark:bg-[#182620]">
            <button
              type="button"
              onClick={() => setSeason('summer')}
              className={`rounded px-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                season === 'summer'
                  ? 'bg-[#14532D] text-white dark:bg-[#22C55E] dark:text-[#04140A]'
                  : 'text-[#4A5D55] hover:text-[#111C18] dark:text-[#8DA398] dark:hover:text-[#EDF3F0]'
              }`}
            >
              Summer (July)
            </button>
            <button
              type="button"
              onClick={() => setSeason('winter')}
              className={`rounded px-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                season === 'winter'
                  ? 'bg-[#14532D] text-white dark:bg-[#22C55E] dark:text-[#04140A]'
                  : 'text-[#4A5D55] hover:text-[#111C18] dark:text-[#8DA398] dark:hover:text-[#EDF3F0]'
              }`}
            >
              Winter (Dec 21)
            </button>
          </div>
        </div>

        <div className="mt-3 h-[196px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={profile.rows} margin={{ top: 6, right: 2, left: -20, bottom: 0 }}>
              <CartesianGrid stroke={chartGridColor} strokeDasharray="3 3" />
              <XAxis
                dataKey="hourNum"
                tick={{ fill: chartTickFill, fontSize: 10 }}
                tickFormatter={(h) => `${h}h`}
                interval={3}
                stroke={chartAxisStroke}
              />
              <YAxis
                yAxisId="kw"
                tick={{ fill: chartTickFill, fontSize: 10 }}
                stroke={chartAxisStroke}
                domain={[0, season === 'summer' ? 420 : 300]}
              />
              <YAxis
                yAxisId="soc"
                orientation="right"
                tick={{ fill: chartBrandStroke, fontSize: 10 }}
                stroke={chartAxisStroke}
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                width={34}
              />
              <Tooltip
                contentStyle={chartTooltipStyle}
                labelFormatter={(h) => `${String(h).padStart(2, '0')}:00 EET`}
              />
              <Bar yAxisId="kw" dataKey="bess_chg_kw" name="BESS Chg (kW)" fill="#16A34A" fillOpacity={isDark ? 0.5 : 0.38} barSize={6} />
              <Bar yAxisId="kw" dataKey="bess_dis_kw" name="BESS Dis (kW)" fill={isDark ? '#38BDF8' : '#0284C7'} fillOpacity={0.55} barSize={6} />
              <Line yAxisId="kw" type="monotone" dataKey="pv_kw" name="PV Gen (kW)" stroke={chartAmberStroke} strokeWidth={2} dot={false} />
              <Line yAxisId="kw" type="monotone" dataKey="load_kw" name="Load (kW)" stroke={chartLoadStroke} strokeWidth={1.6} strokeDasharray="4 3" dot={false} />
              <Line yAxisId="kw" type="monotone" dataKey="grid_import_kw" name="Grid Import (kW)" stroke={isDark ? '#F87171' : '#DC2626'} strokeWidth={2} dot={false} />
              <Line yAxisId="soc" type="monotone" dataKey="soc_pct" name="SoC (%)" stroke={chartBrandStroke} strokeWidth={1.8} strokeDasharray="2 2" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Chart Legend */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[10px] text-[#5B6E66] dark:text-[#8DA398]">
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-[#D97706] dark:bg-[#FBBF24] inline-block" />Solar</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 border-t border-dashed border-[#64748B] dark:border-[#94A3B8] inline-block" />Building Demand</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-[#DC2626] dark:bg-[#F87171] inline-block" />Grid Power</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-[2px] bg-[#16A34A]/60 inline-block" />Charging</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-[2px] bg-[#0284C7]/75 dark:bg-[#38BDF8]/75 inline-block" />Discharging</span>
          <span className="flex items-center gap-1">
            <span className="h-0.5 w-3 border-t border-dotted border-[#14532D] dark:border-[#4ADE80] inline-block" />
            <span>Battery %</span>
            <InfoTooltip term="soc" size={11} />
          </span>
        </div>

        <div className="mt-2.5 border-t border-[#E6ECE9] pt-2 font-mono tabular-nums text-[10px] text-[#14532D] dark:border-[#1F3029] dark:text-[#4ADE80] flex flex-wrap items-center gap-x-1.5">
          <span>Energy balance verified ({residualKwh} kWh drift)</span>
          <span>·</span>
          <span>92% round-trip efficiency</span>
          <span>·</span>
          <span className="inline-flex items-center">
            <span>{efcPerYr} cycles/yr</span>
            <InfoTooltip term="efc" size={11} />
          </span>
        </div>
      </section>

      {/* 2. Interactive BESS Sizing Sweep */}
      <section className="rounded-lg border border-[#E6ECE9] bg-white p-3.5 dark:border-[#1F3029] dark:bg-[#101A16]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[12px] font-semibold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
              <span>Battery Size Explorer (0–1,000 kWh)</span>
              <InfoTooltip term="bess" />
            </div>
            <div className="text-[10.5px] text-[#5B6E66] dark:text-[#8DA398]">
              {sweepPoint.bess_kwh === 490
                ? 'Recommended 490 kWh sweet spot selected'
                : 'Drag slider to compare local use, peak cut & return'}
            </div>
          </div>
          <div className="font-mono tabular-nums text-sm font-bold text-[#B45309] dark:text-[#FBBF24]">
            {sweepPoint.bess_kwh} kWh
          </div>
        </div>

        <div className="mt-3">
          <input
            type="range"
            min={0}
            max={sweepData.length - 1}
            step={1}
            value={clampedSweepIdx}
            onChange={(e) => setSweepIdx(Number(e.target.value))}
            aria-label="Select BESS capacity in kWh"
            className="rp-slider rp-slider-amber w-full"
          />
          <div className="mt-1 flex justify-between font-mono text-[9.5px] text-[#6B7D75] dark:text-[#8DA398]">
            <span>0</span>
            <span>200</span>
            <span className="font-semibold text-[#B45309] dark:text-[#FBBF24]">490 Knee</span>
            <span>750</span>
            <span>1,000 kWh</span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[#E6ECE9] pt-3 text-[11px] dark:border-[#1F3029]">
          <div>
            <div className="text-[9.5px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
              <span>Used Locally (SCR)</span>
              <InfoTooltip term="scr" size={11} />
            </div>
            <div className="font-mono tabular-nums text-[12.5px] font-semibold text-[#14532D] dark:text-[#4ADE80]">
              {sweepPoint.scr_pct.toFixed(2)}%
            </div>
          </div>
          <div>
            <div className="text-[9.5px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
              <span>Evening Peak Cut</span>
              <InfoTooltip term="peakShave" size={11} />
            </div>
            <div className="font-mono tabular-nums text-[12.5px] font-semibold text-[#B45309] dark:text-[#FBBF24]">
              -{sweepPoint.peak_kw_shave_pct.toFixed(1)}% (-{sweepPoint.peak_kw_shaved.toFixed(1)} kW)
            </div>
          </div>
          <div>
            <div className="text-[9.5px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398]">
              Outage Backup ({criticalLoadKw} kW)
            </div>
            <div className="font-mono tabular-nums text-[12.5px] font-semibold text-[#111C18] dark:text-[#EDF3F0]">
              {sweepPoint.backup_autonomy_hrs.toFixed(2)} hrs
            </div>
          </div>
          <div>
            <div className="text-[9.5px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
              <span>Return (IRR) / Payback</span>
              <InfoTooltip term="irr" size={11} />
            </div>
            <div className="font-mono tabular-nums text-[12.5px] font-semibold text-[#14532D] dark:text-[#4ADE80]">
              {sweepPoint.full_irr.toFixed(2)}% · {sweepPoint.full_pb.toFixed(2)} yrs
            </div>
          </div>
          <div className="col-span-2 flex items-center justify-between border-t border-[#E6ECE9] pt-2 dark:border-[#1F3029]">
            <span className="text-[10px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
              <span>Upfront Cost (incl. {cableCapexM} cables)</span>
              <InfoTooltip term="capex" size={11} />
            </span>
            <span className="font-mono tabular-nums text-[12.5px] font-semibold text-[#111C18] dark:text-[#EDF3F0]">
              {sweepPoint.total_capex_egp.toLocaleString()} EGP
            </span>
          </div>
        </div>

        <div className="mt-3 h-[116px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={sweepData} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
              <CartesianGrid stroke={chartGridColor} strokeDasharray="3 3" />
              <XAxis
                dataKey="bess_kwh"
                tick={{ fill: chartTickFill, fontSize: 9.5 }}
                stroke={chartAxisStroke}
              />
              <YAxis
                tick={{ fill: chartTickFill, fontSize: 9.5 }}
                stroke={chartAxisStroke}
                domain={[0, 30]}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                contentStyle={{ ...chartTooltipStyle, fontSize: 10.5 }}
                labelFormatter={(v) => `${v} kWh BESS`}
              />
              <ReferenceLine x={sweepPoint.bess_kwh} stroke={chartAmberStroke} strokeDasharray="3 3" />
              <Line
                type="monotone"
                dataKey="peak_kw_shave_pct"
                name="Peak Shave %"
                stroke={chartAmberStroke}
                strokeWidth={2}
                dot={{ r: 2.5, fill: chartAmberStroke }}
              />
              <Line
                type="monotone"
                dataKey="full_irr"
                name="Full IRR %"
                stroke={chartBrandStroke}
                strokeWidth={1.8}
                dot={{ r: 2, fill: chartBrandStroke }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#6B7D75] dark:text-[#8DA398]">
          <span>Amber: Peak Cut % (levels off &gt; 490 kWh)</span>
          <span>Green: Annual Return (IRR)</span>
        </div>
      </section>

      {/* 3. Battery Cooling Comparison */}
      <section className="rounded-lg border border-[#E6ECE9] bg-white p-3.5 dark:border-[#1F3029] dark:bg-[#101A16]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[12px] font-semibold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
            <span>Battery Cooling Comparison</span>
            <InfoTooltip term="liquidCooling" />
          </div>
          <div className="flex rounded-md border border-[#DCE3DF] bg-[#F7F9F8] p-0.5 text-[10.5px] font-medium dark:border-[#293E35] dark:bg-[#182620]">
            <button
              type="button"
              onClick={() => setCoolingMode('liquid')}
              className={`rounded px-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                coolingMode === 'liquid'
                  ? 'bg-[#14532D] text-white dark:bg-[#22C55E] dark:text-[#04140A]'
                  : 'text-[#4A5D55] hover:text-[#111C18] dark:text-[#8DA398] dark:hover:text-[#EDF3F0]'
              }`}
            >
              Liquid-Cooled
            </button>
            <button
              type="button"
              onClick={() => setCoolingMode('air')}
              className={`rounded px-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                coolingMode === 'air'
                  ? 'bg-[#B91C1C] text-white dark:bg-[#EF4444] dark:text-white'
                  : 'text-[#4A5D55] hover:text-[#111C18] dark:text-[#8DA398] dark:hover:text-[#EDF3F0]'
              }`}
            >
              Air-Cooled
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-[#E6ECE9] pt-3 text-[11px] dark:border-[#1F3029]">
          <div>
            <div className="text-[9.5px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398]">
              Max Battery Temp (Normal / Heatwave)
            </div>
            <div
              className={`font-mono tabular-nums text-[12px] font-semibold ${
                coolingMode === 'liquid'
                  ? 'text-[#14532D] dark:text-[#4ADE80]'
                  : 'text-[#B91C1C] dark:text-[#F87171]'
              }`}
            >
              {thermal.maxTemp2023} / {thermal.maxTempExtreme}
            </div>
          </div>
          <div>
            <div className="text-[9.5px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
              <span>Heat-Limited Hours</span>
              <InfoTooltip term="bmsDerated" size={11} />
            </div>
            <div
              className={`font-mono tabular-nums text-[12px] font-semibold ${
                coolingMode === 'liquid'
                  ? 'text-[#14532D] dark:text-[#4ADE80]'
                  : 'text-[#B91C1C] dark:text-[#F87171]'
              }`}
            >
              {thermal.bmsDeratedHours}
            </div>
          </div>
          <div>
            <div className="text-[9.5px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
              <span>Expected Battery Life</span>
              <InfoTooltip term="lfp" size={11} />
            </div>
            <div
              className={`font-mono tabular-nums text-[12px] font-semibold ${
                coolingMode === 'liquid'
                  ? 'text-[#14532D] dark:text-[#4ADE80]'
                  : 'text-[#B45309] dark:text-[#FBBF24]'
              }`}
            >
              {thermal.expectedLifeYrs}
            </div>
          </div>
          <div>
            <div className="text-[9.5px] uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
              <span>Cooling Power Used</span>
              <InfoTooltip term="coolingParasitic" size={11} />
            </div>
            <div className="font-mono tabular-nums text-[11px] font-semibold text-[#111C18] dark:text-[#EDF3F0]">
              {thermal.chillerAuxLoad}
            </div>
          </div>
        </div>
        <p className="mt-2.5 border-t border-[#E6ECE9] pt-2 text-[11px] leading-relaxed text-[#4A5D55] dark:border-[#1F3029] dark:text-[#B8C9C0]">
          {thermal.verdict}
        </p>
      </section>
    </div>
  );
};
