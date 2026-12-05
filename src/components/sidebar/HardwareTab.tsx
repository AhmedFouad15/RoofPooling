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
import { InfoTooltip } from '../InfoTooltip';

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

const ICON_TONE: Record<HardwareIcon, { text: string; bg: string }> = {
  sun: { text: 'text-[#B45309] dark:text-[#FBBF24]', bg: 'bg-[#FEF3C7] dark:bg-[#2E230E]' },
  zap: { text: 'text-[#0369A1] dark:text-[#38BDF8]', bg: 'bg-[#E0F2FE] dark:bg-[#0F2736]' },
  battery: { text: 'text-[#14532D] dark:text-[#4ADE80]', bg: 'bg-[#E8F4ED] dark:bg-[#132A1E]' },
  cable: { text: 'text-[#1D4ED8] dark:text-[#60A5FA]', bg: 'bg-[#DBEAFE] dark:bg-[#13233E]' },
};

const CONFIDENCE_LABEL: Record<HardwareItem['unit_price']['confidence'], string> = {
  listed: 'Listed price',
  budget: 'Model allowance',
  indicative: 'Quote required',
};

const fmtInt = (value: number) => Math.round(value).toLocaleString('en-US');

const fmtQty = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 1 });

const fmtEgp = (value: number) => `${fmtInt(value)} EGP`;

const fmtUnitPrice = (item: HardwareItem) =>
  item.unit_price.currency === 'EUR'
    ? `€${fmtInt(item.unit_price.amount)}`
    : `${fmtQty(item.unit_price.amount)} EGP`;

export function buildBomText(hardware: Role2HardwarePayload): string {
  const lines = [
    `Solpool Hardware Procurement Package — ${hardware.scope}`,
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
        bar: 'bg-[#D97706]',
      },
      {
        label: 'Shared BESS',
        value: budget.bess_egp,
        pct: share(budget.bess_egp),
        bar: 'bg-[#14532D] dark:bg-[#22C55E]',
      },
      {
        label: 'LV cable + trench',
        value: budget.cable_egp,
        pct: share(budget.cable_egp),
        bar: 'bg-[#2563EB]',
      },
      {
        label: 'Unallocated',
        value: budget.unallocated_egp,
        pct: share(budget.unallocated_egp),
        bar: 'bg-[#94A3B8] dark:bg-[#64748B]',
      },
    ],
    [budget]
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
    <div className="flex flex-col gap-4">
      {/* Recommended Package */}
      <section className="rounded-lg border border-[#D4E6DC] bg-[#F3F8F5] p-3.5 dark:border-[#1F4A33] dark:bg-[#132A1E]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#14532D] dark:text-[#4ADE80]">
            <PackageCheck className="h-3.5 w-3.5" />
            <span>Recommended Package</span>
          </div>
          <button
            type="button"
            onClick={copyBom}
            className="inline-flex items-center gap-1 rounded-md border border-[#C6D9CE] bg-white px-2 py-1 text-[10px] font-semibold text-[#14532D] transition-colors hover:bg-[#ECF4EF] whitespace-nowrap shrink-0 cursor-pointer dark:border-[#295A40] dark:bg-[#101A16] dark:text-[#4ADE80] dark:hover:bg-[#183325]"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? 'Copied' : 'Copy List'}</span>
          </button>
        </div>
        <p className="mt-1.5 text-[12px] leading-relaxed text-[#1F2E28] dark:text-[#EDF3F0]">{hardware.top_pick}</p>
        <div className="mt-2 border-t border-[#D4E6DC] pt-2 font-mono tabular-nums text-[10px] text-[#3C4F47] dark:border-[#1F4A33] dark:text-[#B8C9C0]">
          {hardware.summary.module_count} panels · {hardware.summary.inverter_count} inverters ·{' '}
          {hardware.summary.bess_count} batteries · {fmtQty(hardware.summary.conductor_m)} m cable
        </div>
      </section>

      {/* Reference Scale Notice */}
      {!isReferenceScale && (
        <div className="rounded-lg border border-[#F0DFC2] bg-[#FFFBEB] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#78350F] dark:border-[#5C451C] dark:bg-[#2A2112] dark:text-[#FCD34D]">
          <span className="font-semibold">Reference list · </span>
          Sized for the Al Dyar 493.2 kWp / 490 kWh compound. Adjust quantities before using on
          another site size.
        </div>
      )}

      {/* Design Summary 2x2 */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3 py-2 dark:border-[#1F3029] dark:bg-[#14211C]">
          <p className="text-[9.5px] font-medium uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
            <span>Solar Panels</span>
            <InfoTooltip term="kwp" size={11} />
          </p>
          <p className="mt-0.5 font-mono tabular-nums text-[12.5px] font-semibold text-[#111C18] dark:text-[#EDF3F0]">
            {hardware.summary.installed_kwp.toFixed(2)} kWp
          </p>
          <p className="font-mono tabular-nums text-[9.5px] text-[#6B7D75] dark:text-[#8DA398]">
            {fmtInt(hardware.summary.array_area_m2)} m² · {hardware.summary.roof_coverage_pct.toFixed(1)}% roof
          </p>
        </div>
        <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3 py-2 dark:border-[#1F3029] dark:bg-[#14211C]">
          <p className="text-[9.5px] font-medium uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
            <span>Inverters (AC)</span>
            <InfoTooltip term="inverter" size={11} />
          </p>
          <p className="mt-0.5 font-mono tabular-nums text-[12.5px] font-semibold text-[#111C18] dark:text-[#EDF3F0]">
            {fmtInt(hardware.summary.ac_kw)} kW
          </p>
          <p className="font-mono tabular-nums text-[9.5px] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
            <span>DC/AC {hardware.summary.dc_ac_ratio.toFixed(2)} · 40 MPPT</span>
            <InfoTooltip term="dcAcRatio" size={11} />
          </p>
        </div>
        <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3 py-2 dark:border-[#1F3029] dark:bg-[#14211C]">
          <p className="text-[9.5px] font-medium uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
            <span>Shared Battery</span>
            <InfoTooltip term="bess" size={11} />
          </p>
          <p className="mt-0.5 font-mono tabular-nums text-[12.5px] font-semibold text-[#14532D] dark:text-[#4ADE80]">
            {hardware.summary.bess_kwh} kWh
          </p>
          <p className="font-mono tabular-nums text-[9.5px] text-[#6B7D75] dark:text-[#8DA398]">
            {hardware.summary.bess_power_kw} kW output
          </p>
        </div>
        <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3 py-2 dark:border-[#1F3029] dark:bg-[#14211C]">
          <p className="text-[9.5px] font-medium uppercase tracking-[0.06em] text-[#6B7D75] dark:text-[#8DA398] flex items-center">
            <span>Street Cables</span>
            <InfoTooltip term="voltageDrop" size={11} />
          </p>
          <p className="mt-0.5 font-mono tabular-nums text-[12.5px] font-semibold text-[#111C18] dark:text-[#EDF3F0]">
            {hardware.reference_design.pooled_hosts} lines
          </p>
          <p className="font-mono tabular-nums text-[9.5px] text-[#6B7D75] dark:text-[#8DA398]">
            {maxVdropPct.toFixed(2)}% max drop · Pass
          </p>
        </div>
      </div>

      {/* Equipment List */}
      {hardware.items.map((item) => {
        const Icon = ICONS[item.icon];
        const tone = ICON_TONE[item.icon];
        return (
          <section
            key={item.id}
            className="rounded-lg border border-[#E6ECE9] bg-white p-3.5 dark:border-[#1F3029] dark:bg-[#101A16]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2.5">
                <div className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${tone.bg}`}>
                  <Icon className={`h-3.5 w-3.5 ${tone.text}`} />
                </div>
                <div className="min-w-0">
                  <div className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-[#5B6E66] dark:text-[#8DA398]">
                    {item.category} · {CONFIDENCE_LABEL[item.unit_price.confidence]}
                  </div>
                  <h3 className="mt-0.5 text-[12.5px] font-semibold leading-snug text-[#111C18] dark:text-[#EDF3F0]">
                    {item.brand} <span className="font-normal text-[#4A5D55] dark:text-[#B8C9C0]">{item.model}</span>
                  </h3>
                  <p className="mt-0.5 text-[10.5px] leading-snug text-[#6B7D75] dark:text-[#8DA398]">{item.tagline}</p>
                </div>
              </div>
            </div>

            {/* Pricing Strip */}
            <div className="mt-3 grid grid-cols-3 gap-2 border-y border-[#E6ECE9] py-2 dark:border-[#1F3029]">
              <div>
                <p className="text-[9px] font-medium uppercase tracking-[0.06em] text-[#7A8B84] dark:text-[#8DA398]">Qty</p>
                <p className="mt-0.5 font-mono tabular-nums text-[11.5px] font-semibold text-[#111C18] dark:text-[#EDF3F0]">
                  {fmtQty(item.quantity)}
                </p>
                <p className="text-[9px] text-[#6B7D75] dark:text-[#8DA398]">{item.quantity_unit}</p>
              </div>
              <div>
                <p className="text-[9px] font-medium uppercase tracking-[0.06em] text-[#7A8B84] dark:text-[#8DA398]">Unit</p>
                <p className="mt-0.5 font-mono tabular-nums text-[11.5px] font-semibold text-[#111C18] dark:text-[#EDF3F0]">
                  {fmtUnitPrice(item)}
                </p>
                <p className="text-[9px] text-[#6B7D75] dark:text-[#8DA398]">{item.unit_price.currency}</p>
              </div>
              <div className="text-right">
                <p className="text-[9px] font-medium uppercase tracking-[0.06em] text-[#7A8B84] dark:text-[#8DA398]">Line Total</p>
                <p className="mt-0.5 font-mono tabular-nums text-[11.5px] font-semibold text-[#14532D] dark:text-[#4ADE80]">
                  {item.line_total_egp != null ? fmtEgp(item.line_total_egp) : 'Quote'}
                </p>
                <p className="text-[9px] text-[#6B7D75] dark:text-[#8DA398]">
                  {item.line_total_egp != null ? 'anchored EGP' : 'EUR line'}
                </p>
              </div>
            </div>
            <p className="mt-1.5 text-[9.5px] leading-relaxed text-[#6B7D75] dark:text-[#8DA398]">
              {item.unit_price.basis}
            </p>

            {/* Key Specs */}
            <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[10px]">
              {item.specs.map((spec) => (
                <div
                  key={spec.label}
                  className="flex items-baseline justify-between gap-2 border-b border-[#F0F4F2] pb-0.5 dark:border-[#192822]"
                >
                  <span className="shrink-0 text-[#6B7D75] dark:text-[#8DA398]">{spec.label}</span>
                  <span className="text-right font-mono tabular-nums text-[#111C18] dark:text-[#EDF3F0]">
                    {spec.value}
                  </span>
                </div>
              ))}
            </div>

            {/* Rationale */}
            <div className="mt-3">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-[#5B6E66] dark:text-[#8DA398]">
                Why This Choice
              </p>
              <ul className="mt-1 space-y-1">
                {item.why.map((reason, index) => (
                  <li
                    key={index}
                    className="flex gap-1.5 text-[11px] leading-relaxed text-[#3C4F47] dark:text-[#B8C9C0]"
                  >
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-[#14532D] dark:text-[#4ADE80]" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Other Options Considered */}
            <div className="mt-2.5 border-t border-[#E6ECE9] pt-2 dark:border-[#1F3029]">
              <p className="text-[9px] font-semibold uppercase tracking-[0.07em] text-[#6B7D75] dark:text-[#8DA398]">
                Other Options Considered
              </p>
              <div className="mt-1 space-y-1">
                {item.alternatives.map((alternative) => (
                  <div key={alternative.label} className="text-[10.5px] leading-relaxed">
                    <span className="font-semibold text-[#2C3E36] dark:text-[#EDF3F0]">{alternative.label}: </span>
                    <span className="text-[#6B7D75] dark:text-[#8DA398]">{alternative.note}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Source Link */}
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#F0F4F2] pt-2 text-[9.5px] text-[#6B7D75] dark:border-[#192822] dark:text-[#8DA398]">
              <span>Source: {item.source.label}</span>
              {item.source.url ? (
                <a
                  href={item.source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-medium text-[#14532D] hover:underline dark:text-[#4ADE80]"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>Open</span>
                </a>
              ) : null}
            </div>
          </section>
        );
      })}

      {/* Cost Breakdown */}
      <section className="rounded-lg border border-[#E6ECE9] bg-white p-3.5 dark:border-[#1F3029] dark:bg-[#101A16]">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[12px] font-semibold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
            <span>Cost Breakdown</span>
            <InfoTooltip term="capex" />
          </p>
          <span className="font-mono text-[10px] text-[#6B7D75] dark:text-[#8DA398]">490 kWh plan</span>
        </div>
        <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#5B6E66] dark:text-[#8DA398]">
          Priced equipment compared to {fmtEgp(budget.modeled_capex_egp)} total project cost.
        </p>

        <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-[#E6ECE9] dark:bg-[#1F3029]">
          {budgetRows.map((row) => (
            <div
              key={row.label}
              className={row.bar}
              style={{ width: `${row.pct}%` }}
              title={`${row.label}: ${row.pct.toFixed(1)}%`}
            />
          ))}
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10.5px]">
          {budgetRows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[#5B6E66] dark:text-[#8DA398]">
                <span className={`h-2 w-2 rounded-full ${row.bar}`} />
                {row.label}
              </span>
              <span className="font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0]">
                {fmtEgp(row.value)}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-3 space-y-1.5 border-t border-[#E6ECE9] pt-2.5 text-[10.5px] dark:border-[#1F3029]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#5B6E66] dark:text-[#8DA398] flex items-center">
              <span>Priced Equipment Subtotal</span>
              <InfoTooltip term="anchoredBom" size={11} />
            </span>
            <span className="font-mono tabular-nums font-semibold text-[#14532D] dark:text-[#4ADE80]">
              {fmtEgp(budget.anchored_egp)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#5B6E66] dark:text-[#8DA398]">Inverters (EUR, priced separately)</span>
            <span className="font-mono tabular-nums font-semibold text-[#111C18] dark:text-[#EDF3F0]">
              €{fmtInt(budget.inverter_eur)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#5B6E66] dark:text-[#8DA398] flex items-center">
              <span>Installation &amp; Site Work</span>
              <InfoTooltip term="unallocatedEpc" size={11} />
            </span>
            <span className="font-mono tabular-nums font-semibold text-[#111C18] dark:text-[#EDF3F0]">
              {fmtEgp(budget.unallocated_egp)}
            </span>
          </div>
        </div>
      </section>

      {/* Notes */}
      <section className="rounded-lg border border-[#E6ECE9] bg-white p-3.5 dark:border-[#1F3029] dark:bg-[#101A16]">
        <p className="text-[12px] font-semibold text-[#111C18] dark:text-[#EDF3F0]">Buying Notes</p>
        <ul className="mt-2 space-y-1.5">
          {hardware.notes.map((note, index) => (
            <li key={index} className="flex gap-2 text-[10.5px] leading-relaxed text-[#4A5D55] dark:text-[#B8C9C0]">
              <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-[#14532D] dark:bg-[#4ADE80]" />
              <span>{note}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-x-2 gap-y-1 border-t border-[#E6ECE9] pt-2 text-[9.5px] text-[#6B7D75] dark:border-[#1F3029] dark:text-[#8DA398]">
          {hardware.sources.map((source, index) => (
            <React.Fragment key={source.label}>
              {index > 0 && <span className="text-[#C7D3CD] dark:text-[#293E35]">·</span>}
              {source.url && /^https?:/.test(source.url) ? (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#14532D] hover:underline dark:hover:text-[#4ADE80]"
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
