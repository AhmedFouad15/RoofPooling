import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BatteryCharging,
  Cable,
  Check,
  Copy,
  ExternalLink,
  Sun,
  Zap,
} from 'lucide-react';
import type { HardwareIcon, HardwareItem, Role2HardwarePayload } from '../types/geospatial';
import type { GlossaryKey } from '../data/glossary';
import { InfoTooltip } from './InfoTooltip';
import { buildBomText } from './sidebar/HardwareTab';

interface HardwareWorkspaceViewProps {
  hardware: Role2HardwarePayload;
  scenarioKey: string;
  maxVdropPct?: number;
}

const ICONS: Record<HardwareIcon, React.ComponentType<{ className?: string }>> = {
  sun: Sun,
  zap: Zap,
  battery: BatteryCharging,
  cable: Cable,
};

const ICON_TONE: Record<HardwareIcon, { text: string; bg: string }> = {
  sun: { text: 'text-[#B45309] dark:text-[#FBBF24]', bg: 'bg-[#FEF3C7] dark:bg-[#2E230E]' },
  zap: { text: 'text-[#0369A1] dark:text-[#38BDF8]', bg: 'bg-[#E0F2FE] dark:bg-[#0F2736]' },
  battery: { text: 'text-[#14532D] dark:text-[#4ADE80]', bg: 'bg-[#E8F4ED] dark:bg-[#132A1E]' },
  cable: { text: 'text-[#1D4ED8] dark:text-[#60A5FA]', bg: 'bg-[#DBEAFE] dark:bg-[#13233E]' },
};

const CONFIDENCE_LABEL: Record<HardwareItem['unit_price']['confidence'], string> = {
  listed: 'Listed Price',
  budget: 'Model Allowance',
  indicative: 'Quote Required',
};

const fmtInt = (v: number) => Math.round(v).toLocaleString('en-US');
const fmtQty = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 1 });
const fmtEgp = (v: number) => `${fmtInt(v)} EGP`;
const fmtUnitPrice = (item: HardwareItem) =>
  item.unit_price.currency === 'EUR'
    ? `€${fmtInt(item.unit_price.amount)}`
    : `${fmtQty(item.unit_price.amount)} EGP`;

export const HardwareWorkspaceView: React.FC<HardwareWorkspaceViewProps> = ({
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
      { label: 'Solar Panels', value: budget.module_egp, pct: share(budget.module_egp), bar: 'bg-[#D97706]' },
      { label: 'Shared Liquid-Cooled Battery', value: budget.bess_egp, pct: share(budget.bess_egp), bar: 'bg-[#14532D] dark:bg-[#22C55E]' },
      { label: 'Underground Cables + Trenching', value: budget.cable_egp, pct: share(budget.cable_egp), bar: 'bg-[#2563EB]' },
      { label: 'Installation, Mounting & Site Work', value: budget.unallocated_egp, pct: share(budget.unallocated_egp), bar: 'bg-[#94A3B8] dark:bg-[#64748B]', term: 'unallocatedEpc' as GlossaryKey },
    ],
    [budget]
  );

  const handleCopyBom = async () => {
    try {
      await navigator.clipboard.writeText(buildBomText(hardware));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-[#F7F9F8] dark:bg-[#0A110E]">
      <div className="mx-auto max-w-[1280px] px-5 py-7 lg:px-8">
        {/* Page Header */}
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DCE3DF] pb-5 dark:border-[#1F3029]">
          <div className="max-w-3xl">
            <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#14532D] dark:text-[#4ADE80]">
              Recommended Hardware &amp; Equipment List
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.02em] text-[#111C18] dark:text-[#EDF3F0]">
              {hardware.scope}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#4A5D55] dark:text-[#B8C9C0]">{hardware.top_pick}</p>
            <div className="mt-2 font-mono tabular-nums text-xs text-[#52645D] dark:text-[#8DA398]">
              {hardware.summary.module_count} panels · {hardware.summary.inverter_count} inverters ·{' '}
              {hardware.summary.bess_count} batteries · {fmtQty(hardware.summary.conductor_m)} m cable
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyBom}
            className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap shrink-0 cursor-pointer dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'List Copied' : 'Copy Full List'}</span>
          </button>
        </header>

        {!isReferenceScale && (
          <div className="mt-5 rounded-lg border border-[#F0DFC2] bg-[#FFFBEB] px-4 py-3 text-xs leading-relaxed text-[#78350F] dark:border-[#5C451C] dark:bg-[#2A2112] dark:text-[#FCD34D]">
            <span className="font-semibold">Reference Equipment Package · </span>
            Equipment counts and pricing below are sized for the Al Dyar 493.2 kWp / 490 kWh
            reference pool. Re-run sizing before applying these quantities to another neighborhood size.
          </div>
        )}

        {/* 4-Stage System Architecture Flow */}
        <section className="mt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
              How the Equipment Connects
            </h2>
            <span className="inline-flex items-center gap-1 font-mono text-xs text-[#5B6E66] dark:text-[#8DA398]">
              {hardware.reference_design.pooled_hosts} host rooftops · max voltage drop {maxVdropPct.toFixed(2)}% (Safe)
              <InfoTooltip term="voltageDrop" size={12} />
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-4">
            {[
              {
                step: '01',
                title: 'Solar Panels',
                term: 'kwp' as GlossaryKey,
                metric: `${hardware.summary.installed_kwp.toFixed(2)} kWp`,
                sub: `${hardware.summary.module_count} panels · ${fmtInt(hardware.summary.array_area_m2)} m² · ${hardware.summary.roof_coverage_pct.toFixed(1)}% roof`,
                subTerm: undefined as GlossaryKey | undefined,
                icon: Sun,
                tone: ICON_TONE.sun,
              },
              {
                step: '02',
                title: 'Inverters (DC to AC)',
                term: 'inverter' as GlossaryKey,
                metric: `${fmtInt(hardware.summary.ac_kw)} kW AC`,
                sub: `${hardware.summary.inverter_count} Inverters · DC/AC ${hardware.summary.dc_ac_ratio.toFixed(2)} · 40 MPPT`,
                subTerm: 'dcAcRatio' as GlossaryKey | undefined,
                icon: Zap,
                tone: ICON_TONE.zap,
              },
              {
                step: '03',
                title: 'Shared Liquid-Cooled Battery',
                term: 'bess' as GlossaryKey,
                metric: `${hardware.summary.bess_kwh} kWh / ${hardware.summary.bess_power_kw} kW`,
                sub: `${hardware.summary.bess_count} Outdoor LFP Cabinets · 29.6°C Max`,
                subTerm: undefined as GlossaryKey | undefined,
                icon: BatteryCharging,
                tone: ICON_TONE.battery,
              },
              {
                step: '04',
                title: 'Underground Street Cables',
                term: 'voltageDrop' as GlossaryKey,
                metric: `${fmtQty(hardware.summary.conductor_m)} m`,
                sub: `${hardware.reference_design.pooled_hosts} Armored Underground Feeders · IEC Safe`,
                subTerm: undefined as GlossaryKey | undefined,
                icon: Cable,
                tone: ICON_TONE.cable,
              },
            ].map((stage, idx) => {
              const Icon = stage.icon;
              return (
                <div
                  key={stage.step}
                  className="relative flex flex-col justify-between rounded-xl border border-[#DCE3DF] bg-white p-4 dark:border-[#1F3029] dark:bg-[#101A16]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${stage.tone.bg}`}>
                      <Icon className={`h-4 w-4 ${stage.tone.text}`} />
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-[#7A8B84] dark:text-[#8DA398]">
                      Step {stage.step}
                    </span>
                  </div>
                  <div className="mt-3">
                    <div className="flex items-center gap-1 text-xs font-medium text-[#52645D] dark:text-[#8DA398]">
                      <span>{stage.title}</span>
                      <InfoTooltip term={stage.term} size={11} />
                    </div>
                    <div className="mt-0.5 font-mono tabular-nums text-base font-bold text-[#111C18] dark:text-[#EDF3F0]">
                      {stage.metric}
                    </div>
                    <div className="mt-1 flex items-center text-[11px] text-[#64746E] dark:text-[#8DA398]">
                      <span>{stage.sub}</span>
                      {stage.subTerm && <InfoTooltip term={stage.subTerm} size={11} />}
                    </div>
                  </div>
                  {idx < 3 && (
                    <ArrowRight className="pointer-events-none hidden md:block absolute top-1/2 -right-3 z-10 h-4 w-4 -translate-y-1/2 rounded-full bg-[#F7F9F8] text-[#14532D] dark:bg-[#0A110E] dark:text-[#4ADE80]" />
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Detailed Hardware Cards (2-Column Grid) */}
        <section className="mt-7">
          <h2 className="font-display text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
            Selected Equipment Specifications
          </h2>

          <div className="mt-3 grid grid-cols-1 gap-5 lg:grid-cols-2">
            {hardware.items.map((item) => {
              const Icon = ICONS[item.icon];
              const tone = ICON_TONE[item.icon];
              return (
                <article
                  key={item.id}
                  className="flex flex-col rounded-xl border border-[#DCE3DF] bg-white p-5 dark:border-[#1F3029] dark:bg-[#101A16]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone.bg}`}>
                        <Icon className={`h-4.5 w-4.5 ${tone.text}`} />
                      </div>
                      <div>
                        <div className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#5B6E66] dark:text-[#8DA398]">
                          {item.category} · {CONFIDENCE_LABEL[item.unit_price.confidence]}
                        </div>
                        <h3 className="mt-0.5 font-display text-base font-bold text-[#111C18] dark:text-[#EDF3F0]">
                          {item.brand}{' '}
                          <span className="font-medium text-[#4A5D55] dark:text-[#B8C9C0]">{item.model}</span>
                        </h3>
                        <p className="mt-0.5 text-xs text-[#64746E] dark:text-[#8DA398]">{item.tagline}</p>
                      </div>
                    </div>
                  </div>

                  {/* Quantity & Cost Row */}
                  <div className="mt-4 grid grid-cols-3 gap-3 border-y border-[#E6ECE9] py-3 dark:border-[#1F3029]">
                    <div>
                      <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#7A8B84] dark:text-[#8DA398]">
                        Quantity
                      </div>
                      <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
                        {fmtQty(item.quantity)}
                      </div>
                      <div className="text-[10.5px] text-[#64746E] dark:text-[#8DA398]">{item.quantity_unit}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#7A8B84] dark:text-[#8DA398]">
                        Unit Price
                      </div>
                      <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
                        {fmtUnitPrice(item)}
                      </div>
                      <div className="text-[10.5px] text-[#64746E] dark:text-[#8DA398]">{item.unit_price.currency}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#7A8B84] dark:text-[#8DA398]">
                        Line Total
                      </div>
                      <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-[#14532D] dark:text-[#4ADE80]">
                        {item.line_total_egp != null ? fmtEgp(item.line_total_egp) : 'EUR Quote'}
                      </div>
                      <div className="text-[10.5px] text-[#64746E] dark:text-[#8DA398]">
                        {item.line_total_egp != null ? 'Anchored EGP' : 'Excluded from EGP sum'}
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#64746E] dark:text-[#8DA398]">
                    {item.unit_price.basis}
                  </p>

                  {/* Specifications Table */}
                  <div className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                    {item.specs.map((spec) => (
                      <div
                        key={spec.label}
                        className="flex items-baseline justify-between gap-2 border-b border-[#F0F4F2] pb-1 dark:border-[#192822]"
                      >
                        <span className="text-[#64746E] dark:text-[#8DA398]">{spec.label}</span>
                        <span className="text-right font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0]">
                          {spec.value}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Why This Choice */}
                  <div className="mt-4">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#52645D] dark:text-[#8DA398]">
                      Why This Choice
                    </div>
                    <ul className="mt-1.5 space-y-1.5">
                      {item.why.map((reason, idx) => (
                        <li key={idx} className="flex gap-2 text-xs leading-relaxed text-[#33413B] dark:text-[#B8C9C0]">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14532D] dark:text-[#4ADE80]" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Other Options Considered */}
                  <div className="mt-4 flex-1 border-t border-[#E6ECE9] pt-3 dark:border-[#1F3029]">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#64746E] dark:text-[#8DA398]">
                      Other Options Considered
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {item.alternatives.map((alt) => (
                        <p key={alt.label} className="text-xs leading-relaxed">
                          <span className="font-semibold text-[#2C3E36] dark:text-[#EDF3F0]">{alt.label}: </span>
                          <span className="text-[#64746E] dark:text-[#8DA398]">{alt.note}</span>
                        </p>
                      ))}
                    </div>
                  </div>

                  {/* Source */}
                  <div className="mt-4 flex items-center justify-between border-t border-[#F0F4F2] pt-2.5 text-[11px] text-[#64746E] dark:border-[#192822] dark:text-[#8DA398]">
                    <span>Reference: {item.source.label}</span>
                    {item.source.url && (
                      <a
                        href={item.source.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#14532D] hover:underline dark:text-[#4ADE80]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>View Source</span>
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Cost Breakdown & Buying Notes */}
        <section className="mt-7 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-[#DCE3DF] bg-white p-5 dark:border-[#1F3029] dark:bg-[#101A16]">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
                <span>Cost Breakdown (490 kWh Plan)</span>
                <InfoTooltip term="capex" size={13} />
              </h2>
              <span className="font-mono tabular-nums text-xs font-semibold text-[#14532D] dark:text-[#4ADE80]">
                {fmtEgp(budget.modeled_capex_egp)}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#5B6E66] dark:text-[#8DA398]">
              How local Egyptian equipment quotes compare against the total estimated project cost.
            </p>

            <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-[#E6ECE9] dark:bg-[#1F3029]">
              {budgetRows.map((row) => (
                <div
                  key={row.label}
                  className={row.bar}
                  style={{ width: `${row.pct}%` }}
                  title={`${row.label}: ${row.pct.toFixed(1)}%`}
                />
              ))}
            </div>

            <div className="mt-4 space-y-2 text-xs">
              {budgetRows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-[#4A5D55] dark:text-[#B8C9C0]">
                    <span className={`h-2.5 w-2.5 rounded-full ${row.bar}`} />
                    <span>{row.label}</span>
                    {row.term && <InfoTooltip term={row.term} size={11} />}
                  </span>
                  <span className="font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0]">
                    {fmtEgp(row.value)} ({row.pct.toFixed(1)}%)
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-[#E6ECE9] pt-3 text-xs dark:border-[#1F3029]">
              <div className="flex justify-between">
                <span className="inline-flex items-center gap-1 text-[#5B6E66] dark:text-[#8DA398]">
                  <span>Priced Equipment Subtotal</span>
                  <InfoTooltip term="anchoredBom" size={11} />
                </span>
                <span className="font-mono tabular-nums font-bold text-[#14532D] dark:text-[#4ADE80]">
                  {fmtEgp(budget.anchored_egp)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5B6E66] dark:text-[#8DA398]">Inverters (EUR quote, not in EGP sum)</span>
                <span className="font-mono tabular-nums font-semibold text-[#111C18] dark:text-[#EDF3F0]">
                  €{fmtInt(budget.inverter_eur)}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#DCE3DF] bg-white p-5 dark:border-[#1F3029] dark:bg-[#101A16]">
            <h2 className="font-display text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
              Buying &amp; Installation Notes
            </h2>
            <ul className="mt-3 space-y-2">
              {hardware.notes.map((note, idx) => (
                <li key={idx} className="flex gap-2.5 text-xs leading-relaxed text-[#4A5D55] dark:text-[#B8C9C0]">
                  <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#14532D] dark:bg-[#4ADE80]" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-x-2.5 gap-y-1 border-t border-[#E6ECE9] pt-3 text-[11px] text-[#64746E] dark:border-[#1F3029] dark:text-[#8DA398]">
              {hardware.sources.map((src, i) => (
                <React.Fragment key={src.label}>
                  {i > 0 && <span className="text-[#CBD5D0] dark:text-[#293E35]">·</span>}
                  {src.url && /^https?:/.test(src.url) ? (
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-[#14532D] hover:underline dark:hover:text-[#4ADE80]"
                    >
                      {src.label}
                    </a>
                  ) : (
                    <span>{src.label}</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
