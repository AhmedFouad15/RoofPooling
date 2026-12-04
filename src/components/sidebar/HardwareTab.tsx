import React, { useMemo, useState } from 'react';
import {
  BatteryCharging,
  Cable,
  Check,
  Copy,
  ExternalLink,
  PackageCheck,
  Sun,
  Zap,
} from 'lucide-react';
import type { HardwareIcon, HardwareItem, Role2HardwarePayload } from '../../types/geospatial';

interface HardwareTabProps {
  hardware: Role2HardwarePayload;
  scenarioKey: string;
  maxVdropPct?: number;
}

type IconComponent = React.ComponentType<{ className?: string }>;

const ICONS: Record<HardwareIcon, IconComponent> = {
  sun: Sun,
  zap: Zap,
  battery: BatteryCharging,
  cable: Cable,
};

const ACCENT: Record<
  HardwareIcon,
  { text: string; border: string; chip: string; icon: string }
> = {
  sun: {
    text: 'text-amber-300',
    border: 'border-l-amber-500',
    chip: 'border-amber-500/35 bg-amber-500/12 text-amber-300',
    icon: 'border-amber-500/30 bg-amber-500/10',
  },
  zap: {
    text: 'text-cyan-300',
    border: 'border-l-cyan-500',
    chip: 'border-cyan-500/35 bg-cyan-500/12 text-cyan-300',
    icon: 'border-cyan-500/30 bg-cyan-500/10',
  },
  battery: {
    text: 'text-emerald-300',
    border: 'border-l-emerald-500',
    chip: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300',
    icon: 'border-emerald-500/30 bg-emerald-500/10',
  },
  cable: {
    text: 'text-blue-300',
    border: 'border-l-blue-500',
    chip: 'border-blue-500/35 bg-blue-500/12 text-blue-300',
    icon: 'border-blue-500/30 bg-blue-500/10',
  },
};

const CONFIDENCE_LABEL: Record<HardwareItem['unit_price']['confidence'], string> = {
  listed: 'Listed price',
  budget: 'Model allowance',
  indicative: 'Quote required',
};

const CONFIDENCE_TONE: Record<HardwareItem['unit_price']['confidence'], string> = {
  listed: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  budget: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  indicative: 'border-slate-600/60 bg-slate-800/60 text-slate-300',
};

const fmtInt = (value: number) => Math.round(value).toLocaleString('en-US');

const fmtQty = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 1 });

const fmtEgp = (value: number) => `${fmtInt(value)} EGP`;

const fmtUnitPrice = (item: HardwareItem) =>
  item.unit_price.currency === 'EUR'
    ? `€${fmtInt(item.unit_price.amount)}`
    : `${fmtQty(item.unit_price.amount)} EGP`;

function buildBomText(hardware: Role2HardwarePayload) {
  const lines = [
    `Role 2 procurement package — ${hardware.scope}`,
    `Top pick: ${hardware.top_pick}`,
    '',
    ...hardware.items.map((item) => {
      const total =
        item.line_total_egp != null ? fmtEgp(item.line_total_egp) : 'Quote required';
      return `${item.category}: ${fmtQty(item.quantity)} ${item.quantity_unit} × ${item.brand} ${item.model} @ ${fmtUnitPrice(item)} = ${total}`;
    }),
    '',
    `Anchored EGP subtotal: ${fmtEgp(hardware.budget.anchored_egp)}`,
    `Inverters (EUR, excluded): €${fmtInt(hardware.budget.inverter_eur)}`,
    `Modelled CAPEX at 490 kWh: ${fmtEgp(hardware.budget.modeled_capex_egp)}`,
    `Unallocated balance: ${fmtEgp(hardware.budget.unallocated_egp)}`,
    '',
    ...hardware.notes.map((note) => `- ${note}`),
  ];
  return lines.join('\n');
}

export const HardwareTab: React.FC<HardwareTabProps> = ({
  hardware,
  scenarioKey,
  maxVdropPct = 2.46,
}) => {
  const [copied, setCopied] = useState(false);
  const isReferenceScale = scenarioKey === 'al_dyar_compound';

  const budget = hardware.budget;
  const share = (value: number) =>
    budget.modeled_capex_egp > 0 ? (value / budget.modeled_capex_egp) * 100 : 0;

  const budgetRows = useMemo(
    () => [
      {
        label: 'PV modules',
        value: budget.module_egp,
        pct: share(budget.module_egp),
        tone: 'bg-amber-400',
        text: 'text-amber-300',
      },
      {
        label: 'BESS',
        value: budget.bess_egp,
        pct: share(budget.bess_egp),
        tone: 'bg-emerald-400',
        text: 'text-emerald-300',
      },
      {
        label: 'LV cable + trench',
        value: budget.cable_egp,
        pct: share(budget.cable_egp),
        tone: 'bg-blue-400',
        text: 'text-blue-300',
      },
      {
        label: 'Unallocated',
        value: budget.unallocated_egp,
        pct: share(budget.unallocated_egp),
        tone: 'bg-slate-500',
        text: 'text-slate-300',
      },
    ],
    [budget],
  );

  const copyBom = async () => {
    try {
      await navigator.clipboard.writeText(buildBomText(hardware));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* Procurement verdict */}
      <section className="rounded-lg border border-emerald-500/30 border-l-[3px] border-l-emerald-500 bg-emerald-500/8 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.09em] text-emerald-400">
            <PackageCheck className="h-3.5 w-3.5" />
            Procurement verdict
          </div>
          <button
            type="button"
            onClick={copyBom}
            className="inline-flex items-center gap-1 rounded-md border border-slate-600/60 bg-slate-900/60 px-1.5 py-1 text-[9px] font-semibold text-slate-300 transition-colors hover:border-emerald-500/40 hover:text-emerald-300"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied' : 'Copy BOM'}
          </button>
        </div>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-100">
          {hardware.top_pick}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[9px] font-semibold">
          <span className="rounded-sm border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-amber-300">
            {hardware.summary.module_count} modules
          </span>
          <span className="rounded-sm border border-cyan-500/25 bg-cyan-500/10 px-1.5 py-0.5 text-cyan-300">
            {hardware.summary.inverter_count} inverters
          </span>
          <span className="rounded-sm border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-300">
            {hardware.summary.bess_count} BESS cabinets
          </span>
          <span className="rounded-sm border border-blue-500/25 bg-blue-500/10 px-1.5 py-0.5 text-blue-300">
            {fmtQty(hardware.summary.conductor_m)} m cable
          </span>
        </div>
      </section>

      {/* Scale guard */}
      {!isReferenceScale && (
        <div className="rounded-lg border border-amber-500/30 border-l-[3px] border-l-amber-500 bg-amber-500/8 px-3 py-2 text-[10px] leading-relaxed text-amber-100">
          <span className="font-bold uppercase tracking-[0.06em] text-amber-400">Reference package · </span>
          This BOM is validated against the Al Dyar 493.2 kWp / 490 kWh design. Re-run the sizing sweep
          before reusing these quantities on the active scale.
        </div>
      )}

      {/* Design summary */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-slate-400/18 bg-[#182234]/90 px-2.5 py-2">
          <p className="text-[9px] font-semibold uppercase tracking-[0.06em] text-slate-500">PV array</p>
          <p className="mt-0.5 font-mono text-[12px] font-semibold text-amber-300">
            {hardware.summary.installed_kwp.toFixed(2)} kWp
          </p>
          <p className="font-mono text-[9px] text-slate-400">
            {fmtInt(hardware.summary.array_area_m2)} m² · {hardware.summary.roof_coverage_pct.toFixed(1)}% roof
          </p>
        </div>
        <div className="rounded-lg border border-slate-400/18 bg-[#182234]/90 px-2.5 py-2">
          <p className="text-[9px] font-semibold uppercase tracking-[0.06em] text-slate-500">AC conversion</p>
          <p className="mt-0.5 font-mono text-[12px] font-semibold text-cyan-300">
            {fmtInt(hardware.summary.ac_kw)} kW
          </p>
          <p className="font-mono text-[9px] text-slate-400">
            DC/AC {hardware.summary.dc_ac_ratio.toFixed(2)} · 40 MPPT
          </p>
        </div>
        <div className="rounded-lg border border-slate-400/18 bg-[#182234]/90 px-2.5 py-2">
          <p className="text-[9px] font-semibold uppercase tracking-[0.06em] text-slate-500">Storage pair</p>
          <p className="mt-0.5 font-mono text-[12px] font-semibold text-emerald-300">
            {hardware.summary.bess_kwh} kWh
          </p>
          <p className="font-mono text-[9px] text-slate-400">
            {hardware.summary.bess_power_kw} kW · {(hardware.summary.bess_power_kw / hardware.summary.bess_kwh).toFixed(2)}C
          </p>
        </div>
        <div className="rounded-lg border border-slate-400/18 bg-[#182234]/90 px-2.5 py-2">
          <p className="text-[9px] font-semibold uppercase tracking-[0.06em] text-slate-500">Collection</p>
          <p className="mt-0.5 font-mono text-[12px] font-semibold text-blue-300">
            {hardware.reference_design.pooled_hosts} feeders
          </p>
          <p className="font-mono text-[9px] text-slate-400">
            max ΔV {maxVdropPct.toFixed(2)}% · IEC pass
          </p>
        </div>
      </div>

      {/* Hardware cards */}
      {hardware.items.map((item) => {
        const Icon = ICONS[item.icon];
        const accent = ACCENT[item.icon];
        return (
          <section
            key={item.id}
            className={`rounded-lg border border-slate-400/18 border-l-[3px] ${accent.border} bg-[#182234]/85 p-3`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2">
                <div className={`mt-0.5 rounded-md border p-1.5 ${accent.icon}`}>
                  <Icon className={`h-3.5 w-3.5 ${accent.text}`} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-[9px] font-bold uppercase tracking-[0.09em] ${accent.text}`}>
                      {item.category}
                    </span>
                    <span className="rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-1 py-[1px] text-[8px] font-bold uppercase tracking-wider text-emerald-300">
                      Recommended
                    </span>
                  </div>
                  <h3 className="mt-0.5 text-[12px] font-bold leading-snug text-white">
                    {item.brand}{' '}
                    <span className="font-semibold text-slate-300">{item.model}</span>
                  </h3>
                  <p className="text-[10px] leading-snug text-slate-400">{item.tagline}</p>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-sm border px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.05em] ${CONFIDENCE_TONE[item.unit_price.confidence]}`}
              >
                {CONFIDENCE_LABEL[item.unit_price.confidence]}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-md border border-slate-700/60 bg-[#0B111B]/60 p-2">
              <div>
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.05em] text-slate-500">Qty</p>
                <p className="mt-0.5 font-mono text-[11px] font-semibold text-white">
                  {fmtQty(item.quantity)}
                </p>
                <p className="text-[8.5px] text-slate-500">{item.quantity_unit}</p>
              </div>
              <div>
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.05em] text-slate-500">Unit</p>
                <p className="mt-0.5 font-mono text-[11px] font-semibold text-slate-200">
                  {fmtUnitPrice(item)}
                </p>
                <p className="text-[8.5px] text-slate-500">{item.unit_price.currency}</p>
              </div>
              <div className="text-right">
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.05em] text-slate-500">Line total</p>
                <p className={`mt-0.5 font-mono text-[11px] font-semibold ${item.line_total_egp != null ? accent.text : 'text-slate-400'}`}>
                  {item.line_total_egp != null ? fmtEgp(item.line_total_egp) : 'Quote'}
                </p>
                <p className="text-[8.5px] text-slate-500">
                  {item.line_total_egp != null ? 'anchored EGP' : 'EUR line'}
                </p>
              </div>
            </div>
            <p className="mt-1 text-[9px] leading-relaxed text-slate-500">{item.unit_price.basis}</p>

            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[9.5px]">
              {item.specs.map((spec) => (
                <div key={spec.label} className="flex items-baseline justify-between gap-2 border-b border-slate-800/60 pb-0.5">
                  <span className="shrink-0 text-slate-500">{spec.label}</span>
                  <span className="text-right font-mono text-slate-200">{spec.value}</span>
                </div>
              ))}
            </div>

            <div className="mt-2.5">
              <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-slate-400">Why this pick</p>
              <ul className="mt-1 space-y-1">
                {item.why.map((reason, index) => (
                  <li key={index} className="flex gap-1.5 text-[10.5px] leading-relaxed text-slate-300">
                    <Check className={`mt-0.5 h-3 w-3 shrink-0 ${accent.text}`} />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-2.5 rounded-md border border-slate-700/60 bg-slate-900/50 p-2">
              <p className="text-[8.5px] font-bold uppercase tracking-[0.08em] text-slate-500">
                Screened alternatives
              </p>
              <div className="mt-1 space-y-1">
                {item.alternatives.map((alternative) => (
                  <div key={alternative.label} className="text-[10px] leading-relaxed">
                    <span className="font-semibold text-slate-300">{alternative.label}: </span>
                    <span className="text-slate-500">{alternative.note}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-800 pt-1.5 text-[9px] text-slate-500">
              <span>Source: {item.source.label}</span>
              {item.source.url ? (
                <a
                  href={item.source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 text-slate-400 transition-colors hover:text-emerald-300"
                >
                  <ExternalLink className="h-3 w-3" />
                  Open
                </a>
              ) : null}
            </div>
          </section>
        );
      })}

      {/* Budget reconciliation */}
      <section className="rounded-lg border border-slate-400/18 bg-[#182234]/85 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold text-white">Budget reconciliation</p>
          <span className="font-mono text-[9px] text-slate-400">490 kWh knee</span>
        </div>
        <p className="text-[10px] leading-relaxed text-slate-400">
          Anchored EGP lines vs. the {fmtEgp(budget.modeled_capex_egp)} modelled CAPEX.
        </p>

        <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
          {budgetRows.map((row) => (
            <div
              key={row.label}
              className={row.tone}
              style={{ width: `${row.pct}%` }}
              title={`${row.label}: ${row.pct.toFixed(1)}%`}
            />
          ))}
        </div>

        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[9.5px]">
          {budgetRows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-slate-400">
                <span className={`h-1.5 w-1.5 rounded-full ${row.tone}`} />
                {row.label}
              </span>
              <span className={`font-mono ${row.text}`}>{fmtEgp(row.value)}</span>
            </div>
          ))}
        </div>

        <div className="mt-2 space-y-1 border-t border-slate-800 pt-2 text-[10px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Anchored BOM subtotal</span>
            <span className="font-mono font-semibold text-emerald-300">{fmtEgp(budget.anchored_egp)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Inverters (EUR, excluded)</span>
            <span className="font-mono font-semibold text-cyan-300">€{fmtInt(budget.inverter_eur)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Unallocated: mounting, EMS, install, contingency</span>
            <span className="font-mono font-semibold text-slate-200">{fmtEgp(budget.unallocated_egp)}</span>
          </div>
        </div>
      </section>

      {/* Notes */}
      <section className="rounded-lg border border-slate-400/18 bg-[#182234]/85 p-3">
        <p className="text-[11px] font-bold text-white">Procurement notes</p>
        <ul className="mt-1.5 space-y-1.5">
          {hardware.notes.map((note, index) => (
            <li key={index} className="flex gap-1.5 text-[10px] leading-relaxed text-slate-400">
              <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-slate-500" />
              <span>{note}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-wrap gap-x-2 gap-y-1 border-t border-slate-800 pt-2 text-[9px] text-slate-500">
          {hardware.sources.map((source, index) => (
            <React.Fragment key={source.label}>
              {index > 0 && <span className="text-slate-700">·</span>}
              {source.url && /^https?:/.test(source.url) ? (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="transition-colors hover:text-emerald-300"
                >
                  {source.label}
                </a>
              ) : (
                <span>{source.label}</span>
              )}
            </React.Fragment>
          ))}
        </div>
      </section>
    </div>
  );
};
