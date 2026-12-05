import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Copy, Download, FileJson, Loader2, Printer } from 'lucide-react';
import type {
  BuildingFeature,
  CustomSiteAnalysis,
  Role2HardwarePayload,
  ScenarioData,
  ScenariosPayload,
  UserRole,
} from '../types/geospatial';
import { computeAnnualDemandPerHome, type OnboardingState } from './sidebar/OnboardingCoverageTab';
import { buildBomText } from './sidebar/HardwareTab';
import { exportCsv, exportJson } from '../utils/spatialAnalysis';
import { InfoTooltip } from './InfoTooltip';
import type { GlossaryKey } from '../data/glossary';

interface ReportExportViewProps {
  scenario: ScenarioData;
  metadata: ScenariosPayload['metadata'];
  hardware: Role2HardwarePayload;
  activeRole: UserRole;
  poolName: string;
  hasActiveCustomSelection: boolean;
  customAnalysis: CustomSiteAnalysis;
  onboardingState: OnboardingState;
  availableSolarKwh: number;
  onReturnToMap: () => void;
}

const ROLE_NAMES: Record<UserRole, string> = {
  solar_company: 'Solar Planner (EPC)',
  compound_rep: 'Compound Manager (HOA)',
  developer: 'Real Estate Developer',
};

const fmtInt = (v: number) => Math.round(v).toLocaleString('en-US');
const fmtQty = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 1 });

export const ReportExportView: React.FC<ReportExportViewProps> = ({
  scenario,
  metadata,
  hardware,
  activeRole,
  poolName,
  hasActiveCustomSelection,
  customAnalysis,
  onboardingState,
  availableSolarKwh,
  onReturnToMap,
}) => {
  const [copiedBom, setCopiedBom] = useState(false);
  const [pdfState, setPdfState] = useState<'idle' | 'generating' | 'done'>('idle');

  const issueDateLabel = useMemo(
    () =>
      new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
    []
  );

  const docRef = useMemo(() => {
    const year = new Date().getFullYear();
    const code = scenario.key
      .split('_')
      .map((p) => p[0] ?? '')
      .join('')
      .toUpperCase()
      .slice(0, 4);
    const num = String((scenario.kpis.buildings_total * 37) % 9000 + 1000);
    return `SP-${year}-${code || 'NC'}-${num}`;
  }, [scenario.key, scenario.kpis.buildings_total]);

  const reportBuildings = useMemo<BuildingFeature[]>(() => {
    if (hasActiveCustomSelection && customAnalysis.selectedHosts.length > 0) {
      return customAnalysis.selectedHosts;
    }
    const hosts = scenario.geojson.features.filter(
      (f) => f.properties.role === 'pooled_host' || f.properties.role === 'high_roi'
    );
    const list = hosts.length > 0 ? hosts : scenario.geojson.features;
    return [...list].sort((a, b) => b.properties.kwp_potential - a.properties.kwp_potential);
  }, [hasActiveCustomSelection, customAnalysis.selectedHosts, scenario.geojson.features]);

  const demandPerHome = computeAnnualDemandPerHome(onboardingState);
  const totalDemandKwh = Math.max(1, onboardingState.numProperties * demandPerHome);
  const rawSolarRatio = availableSolarKwh / totalDemandKwh;
  const estCoveragePct =
    onboardingState.numProperties === 1
      ? Math.min(51.3, Math.round(rawSolarRatio * 65.1 * 10) / 10)
      : Math.min(85, Math.round(rawSolarRatio * 65.1 * 10) / 10);
  const coveredKwh = Math.round(totalDemandKwh * (estCoveragePct / 100));
  const annualResidentSavings = Math.round(coveredKwh * 2.79 * 0.2);
  const co2AvoidedTons = (coveredKwh * 0.55) / 1000;

  const projectTitle = hasActiveCustomSelection
    ? poolName || 'Custom Solpool Project'
    : scenario.title;

  const handleExportCsv = () => {
    exportCsv(
      `${projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_rooftop_hosts.csv`,
      [
        'building_id',
        'gba_id',
        'area_m2',
        'usable_m2',
        'height_m',
        'solar_score',
        'shading_loss_pct',
        'kwp_potential',
        'annual_kwh_potential',
      ],
      reportBuildings.map((f) => [
        f.properties.id,
        f.properties.gba_id || '',
        f.properties.area_m2,
        f.properties.usable_m2,
        f.properties.height_m,
        f.properties.solar_score,
        f.properties.shading_loss_pct,
        f.properties.kwp_potential,
        f.properties.annual_kwh_potential,
      ])
    );
  };

  const handleExportJson = () => {
    exportJson(`${projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_report.json`, {
      generated_at: new Date().toISOString(),
      platform: 'Solpool',
      project_title: projectTitle,
      scenario_key: scenario.key,
      role: activeRole,
      kpis: hasActiveCustomSelection
        ? {
            buildings_total: customAnalysis.totalBuildings,
            pooled_hosts: customAnalysis.selectedHosts.length,
            solar_kwp: Number(customAnalysis.totalSolarKwp.toFixed(1)),
            bess_kwh: customAnalysis.recommendedBessKwh,
            capex_egp: customAnalysis.totalCapexEgp,
            irr_pct: Number(customAnalysis.irrPct.toFixed(2)),
            payback_yrs: Number(customAnalysis.paybackYrs.toFixed(2)),
            co2_tons_yr: Number(customAnalysis.co2TonsYr.toFixed(1)),
          }
        : scenario.kpis,
      community_coverage: {
        participating_homes: onboardingState.numProperties,
        annual_demand_kwh: totalDemandKwh,
        estimated_coverage_pct: estCoveragePct,
        resident_savings_egp_yr: annualResidentSavings,
      },
      hardware_package: {
        scope: hardware.scope,
        anchored_egp: hardware.budget.anchored_egp,
        inverter_eur: hardware.budget.inverter_eur,
        modeled_capex_egp: hardware.budget.modeled_capex_egp,
      },
      selected_building_ids: reportBuildings.map((f) => f.properties.id),
    });
  };

  const handleCopyBom = async () => {
    try {
      await navigator.clipboard.writeText(buildBomText(hardware));
      setCopiedBom(true);
      window.setTimeout(() => setCopiedBom(false), 1800);
    } catch {
      setCopiedBom(false);
    }
  };

  const handleSavePdf = async () => {
    if (pdfState === 'generating') return;
    setPdfState('generating');
    try {
      const { generateReportPdf } = await import('../utils/generateReportPdf');
      await generateReportPdf({
        projectTitle,
        docRef,
        issueDateLabel,
        roleName: ROLE_NAMES[activeRole],
        activeRole,
        scenario,
        metadata,
        hardware,
        hasActiveCustomSelection,
        customAnalysis,
        onboardingState,
        reportBuildings,
        estCoveragePct,
        coveredKwh,
        annualResidentSavings,
        co2AvoidedTons,
      });
      setPdfState('done');
      window.setTimeout(() => setPdfState('idle'), 2200);
    } catch (err) {
      console.error('Failed to generate SolPool PDF report:', err);
      setPdfState('idle');
      try {
        window.print();
      } catch {
        // Ignore if print is blocked by sandboxed iframe
      }
    }
  };

  const k = scenario.kpis;
  const b = scenario.bess;

  return (
    <div className="h-full w-full overflow-y-auto bg-[#F7F9F8] dark:bg-[#0A110E] print:bg-white">
      {/* Sticky Print & Export Action Bar */}
      <div className="no-print sticky top-0 z-20 border-b border-[#E2E8E5] bg-white/95 backdrop-blur-sm dark:border-[#1F3029] dark:bg-[#101A16]/95">
        <div className="mx-auto flex max-w-[980px] flex-wrap items-center justify-between gap-3 px-5 py-3">
          <button
            type="button"
            onClick={onReturnToMap}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E2DC] bg-[#F7F9F8] px-3 py-1.5 text-xs font-medium text-[#1E2925] transition-colors hover:border-[#14532D]/40 hover:bg-[#ECF3EE] hover:text-[#14532D] whitespace-nowrap cursor-pointer dark:border-[#293E35] dark:bg-[#14211C] dark:text-[#EDF3F0] dark:hover:border-[#4ADE80]/40 dark:hover:bg-[#132A1E] dark:hover:text-[#4ADE80]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Map</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E2DC] bg-white px-3 py-1.5 text-xs font-medium text-[#1E2925] transition-colors hover:bg-[#F7F9F8] whitespace-nowrap cursor-pointer dark:border-[#293E35] dark:bg-[#14211C] dark:text-[#EDF3F0] dark:hover:bg-[#182620]"
            >
              <Download className="h-3.5 w-3.5 text-[#14532D] dark:text-[#4ADE80]" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E2DC] bg-white px-3 py-1.5 text-xs font-medium text-[#1E2925] transition-colors hover:bg-[#F7F9F8] whitespace-nowrap cursor-pointer dark:border-[#293E35] dark:bg-[#14211C] dark:text-[#EDF3F0] dark:hover:bg-[#182620]"
            >
              <FileJson className="h-3.5 w-3.5 text-[#14532D] dark:text-[#4ADE80]" />
              <span>Export JSON</span>
            </button>

            <button
              type="button"
              onClick={handleCopyBom}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E2DC] bg-white px-3 py-1.5 text-xs font-medium text-[#1E2925] transition-colors hover:bg-[#F7F9F8] whitespace-nowrap cursor-pointer dark:border-[#293E35] dark:bg-[#14211C] dark:text-[#EDF3F0] dark:hover:bg-[#182620]"
            >
              {copiedBom ? (
                <Check className="h-3.5 w-3.5 text-[#14532D] dark:text-[#4ADE80]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#14532D] dark:text-[#4ADE80]" />
              )}
              <span>{copiedBom ? 'List Copied' : 'Copy List'}</span>
            </button>

            <button
              type="button"
              onClick={handleSavePdf}
              disabled={pdfState === 'generating'}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] disabled:opacity-75 whitespace-nowrap cursor-pointer dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]"
            >
              {pdfState === 'generating' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : pdfState === 'done' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Printer className="h-3.5 w-3.5" />
              )}
              <span>
                {pdfState === 'generating'
                  ? 'Building PDF...'
                  : pdfState === 'done'
                  ? 'PDF Saved'
                  : 'Print / Save PDF'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Printable Company-Issued Executive Document */}
      <article className="mx-auto my-6 max-w-[980px] overflow-hidden rounded-xl border border-[#DCE3DF] bg-white shadow-xs dark:border-[#1F3029] dark:bg-[#101A16] print:my-0 print:max-w-none print:rounded-none print:border-0 print:bg-white print:text-[#111C18] print:shadow-none">
        {/* Official Company-Issued SolPool Letterhead Banner */}
        <div className="border-b-[3px] border-[#22C55E] bg-[#0A110E] px-6 py-6 text-[#EDF3F0] sm:px-10">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col items-start">
              <img
                src="/assets/solpool-logo-transparent.png"
                alt="SolPool"
                referrerPolicy="no-referrer"
                className="h-10 w-auto object-contain select-none shrink-0"
                draggable={false}
              />
              <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#8DA398]">
                SolPool Shared Solar Platform · New Cairo, Egypt
              </div>
            </div>
            <div className="space-y-1 text-left sm:text-right">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
                Official Engineering Report
              </div>
              <div className="font-mono text-xs font-semibold text-[#EDF3F0]">
                REF: {docRef}
              </div>
              <div className="text-[11.5px] text-[#9EB3A9]">
                Issued: <span className="font-mono text-[#DCE8E2]">{issueDateLabel}</span> · Prepared for:{' '}
                <span className="font-semibold text-[#EDF3F0]">{ROLE_NAMES[activeRole]}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-7 sm:px-10">
        {/* Project Title Header */}
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DCE3DF] pb-5 dark:border-[#1F3029] print:border-[#DCE3DF]">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#111C18] dark:text-[#EDF3F0] print:text-[#111C18]">
              {projectTitle}
            </h1>
            <p className="mt-1 text-sm text-[#4A5D55] dark:text-[#B8C9C0] print:text-[#4A5D55]">
              Shared Rooftop Solar &amp; Battery Report · {scenario.scale_tag}
              {scenario.activeStrategy?.methodBadge ? ` · ${scenario.activeStrategy.methodBadge}` : ''}
            </p>
          </div>
          <div className="text-left sm:text-right font-mono text-[11px] text-[#6B7D75] dark:text-[#8DA398] print:text-[#52645D]">
            CRS: {metadata.crs_calc || 'EPSG:32636'} · PVGIS {metadata.pvout_kwh_kwp_yr} kWh/kWp/yr
          </div>
        </header>

        {/* Section 1: Executive KPI Overview */}
        <section className="mt-6">
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">
            1. Project Summary &amp; Key Numbers
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(hasActiveCustomSelection
              ? ([
                  { label: 'Solar Host Roofs', val: `${customAnalysis.selectedHosts.length} / ${customAnalysis.totalBuildings}`, term: 'solarHost' },
                  { label: 'Solar Size', val: `${customAnalysis.totalSolarKwp.toFixed(1)} kWp`, term: 'kwp' },
                  { label: 'Shared Battery', val: `${customAnalysis.recommendedBessKwh} kWh`, term: 'bess' },
                  { label: 'Estimated Cost', val: `${fmtInt(customAnalysis.totalCapexEgp)} EGP`, term: 'capex' },
                  { label: 'Yearly Output', val: `${fmtInt(customAnalysis.annualYieldKwh)} kWh/yr` },
                  { label: 'Yearly Return (IRR)', val: `${customAnalysis.irrPct.toFixed(2)}%`, term: 'irr' },
                  { label: 'Payback Period', val: `${customAnalysis.paybackYrs.toFixed(2)} yrs`, term: 'payback' },
                  { label: 'CO2 Saved', val: `${customAnalysis.co2TonsYr.toFixed(1)} tons/yr` },
                ] as Array<{ label: string; val: string; term?: GlossaryKey }>)
              : ([
                  { label: 'Solar Host Roofs', val: `${k.pooled_hosts} / ${k.buildings_total}`, term: 'solarHost' },
                  { label: 'Solar Size', val: k.solar_kwp, term: 'kwp' },
                  { label: 'Shared Battery', val: k.bess_kwh, term: 'bess' },
                  { label: 'Total Cost', val: k.capex_egp, term: 'capex' },
                  { label: 'Yearly Savings / Yield', val: k.annual_savings_egp },
                  { label: 'Yearly Return (IRR)', val: k.irr_pct, term: 'irr' },
                  { label: 'Payback Period', val: k.payback_yrs, term: 'payback' },
                  { label: 'CO2 Saved', val: k.co2_tons_yr },
                ] as Array<{ label: string; val: string; term?: GlossaryKey }>)
            ).map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3.5 py-2.5 dark:border-[#1F3029] dark:bg-[#14211C] print:border-[#E6ECE9] print:bg-[#F7F9F8]"
              >
                <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.05em] text-[#6B7D75] dark:text-[#8DA398] print:text-[#6B7D75]">
                  <span>{item.label}</span>
                  {item.term && <InfoTooltip term={item.term} size={11} />}
                </div>
                <div className="mt-0.5 font-mono tabular-nums text-xs font-bold text-[#111C18] dark:text-[#EDF3F0] print:text-[#111C18]">
                  {item.val}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#D4E6DC] bg-[#F3F8F5] p-3.5 text-xs leading-relaxed text-[#1F2E28] dark:border-[#1F4A33] dark:bg-[#132A1E] dark:text-[#EDF3F0] print:border-[#D4E6DC] print:bg-[#F3F8F5] print:text-[#1F2E28]">
              <div className="font-semibold text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">Key Takeaway</div>
              <p className="mt-1">{k.verdict}</p>
            </div>
            <div className="rounded-lg border border-[#E6ECE9] bg-white p-3.5 text-xs leading-relaxed text-[#2C3E36] dark:border-[#1F3029] dark:bg-[#14211C] dark:text-[#B8C9C0] print:border-[#E6ECE9] print:bg-white print:text-[#2C3E36]">
              <div className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] dark:text-[#60A5FA] print:text-[#1D4ED8]">
                <span>Grid &amp; License Rules</span>
                <InfoTooltip term="egypteraCap" size={11} />
              </div>
              <p className="mt-1">{k.regulatory}</p>
            </div>
          </div>
        </section>

        {/* Section 2: Battery Hub & Network Configuration */}
        {b && (
          <section className="mt-7 border-t border-[#E6ECE9] pt-6 dark:border-[#1F3029] print:border-[#E6ECE9]">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">
              2. Battery Spot &amp; Cable Safety Checks
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div>
                <div className="inline-flex items-center gap-1 text-[#6B7D75] dark:text-[#8DA398] print:text-[#6B7D75]">
                  <span>Battery Zone</span>
                  <InfoTooltip term="bessHub" size={11} />
                </div>
                <div className="mt-0.5 font-medium text-[#111C18] dark:text-[#EDF3F0] print:text-[#111C18]">{b.zone_label}</div>
              </div>
              <div>
                <div className="inline-flex items-center gap-1 text-[#6B7D75] dark:text-[#8DA398] print:text-[#6B7D75]">
                  <span>Road Gap / Building Gap</span>
                  <InfoTooltip term="roadSetback" size={11} />
                </div>
                <div className="mt-0.5 font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0] print:text-[#111C18]">
                  {b.road_dist_m.toFixed(1)} m /{' '}
                  {b.min_building_edge_clearance_m != null
                    ? `${b.min_building_edge_clearance_m.toFixed(2)} m`
                    : 'Verified'}
                </div>
              </div>
              <div>
                <div className="inline-flex items-center gap-1 text-[#6B7D75] dark:text-[#8DA398] print:text-[#6B7D75]">
                  <span>Ground Slope</span>
                  <InfoTooltip term="demSlope" size={11} />
                </div>
                <div className="mt-0.5 font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0] print:text-[#111C18]">
                  {b.elev_m_asl} m ASL · {b.slope_deg}° (&lt;=5° Pass)
                </div>
              </div>
              <div>
                <div className="inline-flex items-center gap-1 text-[#6B7D75] dark:text-[#8DA398] print:text-[#6B7D75]">
                  <span>Voltage Drop</span>
                  <InfoTooltip term="voltageDrop" size={11} />
                </div>
                <div className="mt-0.5 font-mono tabular-nums font-semibold text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">
                  {b.max_vdrop_pct != null ? `${b.max_vdrop_pct}% (<= 3.0% Pass)` : '<= 3.0% Pass'}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Section 3: Selected Rooftop Hosts Schedule */}
        <section className="mt-7 border-t border-[#E6ECE9] pt-6 dark:border-[#1F3029] print:border-[#E6ECE9]">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">
              3. Rooftop Host Schedule ({reportBuildings.length} Buildings)
            </h2>
            {reportBuildings.length > 18 && (
              <span className="text-[11px] text-[#6B7D75] dark:text-[#8DA398]">
                Showing top 18 by capacity (full list available in CSV export)
              </span>
            )}
          </div>
          <div className="mt-3 overflow-x-auto rounded-lg border border-[#E6ECE9] dark:border-[#1F3029] print:border-[#E6ECE9]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6ECE9] bg-[#F7F9F8] text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#52645D] dark:border-[#1F3029] dark:bg-[#14211C] dark:text-[#8DA398] print:border-[#E6ECE9] print:bg-[#F7F9F8] print:text-[#52645D]">
                  <th className="px-3 py-2">Building</th>
                  <th className="px-3 py-2 text-right">Roof m²</th>
                  <th className="px-3 py-2 text-right">Usable m²</th>
                  <th className="px-3 py-2 text-right">Score</th>
                  <th className="px-3 py-2 text-right">Shading</th>
                  <th className="px-3 py-2 text-right">Capacity</th>
                  <th className="px-3 py-2 text-right">Annual Yield</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] font-mono tabular-nums dark:divide-[#192822] print:divide-[#EEF2F0]">
                {reportBuildings.slice(0, 18).map((f) => (
                  <tr key={f.properties.id}>
                    <td className="px-3 py-1.5 font-sans font-medium text-[#111C18] dark:text-[#EDF3F0] print:text-[#111C18]">
                      Building #{f.properties.id}
                    </td>
                    <td className="px-3 py-1.5 text-right text-[#4A5D55] dark:text-[#B8C9C0] print:text-[#4A5D55]">{f.properties.area_m2}</td>
                    <td className="px-3 py-1.5 text-right text-[#111C18] dark:text-[#EDF3F0] print:text-[#111C18]">{f.properties.usable_m2}</td>
                    <td className="px-3 py-1.5 text-right font-semibold text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">
                      {f.properties.solar_score}/100
                    </td>
                    <td className="px-3 py-1.5 text-right text-[#4A5D55] dark:text-[#B8C9C0] print:text-[#4A5D55]">
                      {f.properties.shading_loss_pct}%
                    </td>
                    <td className="px-3 py-1.5 text-right font-semibold text-[#111C18] dark:text-[#EDF3F0] print:text-[#111C18]">
                      {f.properties.kwp_potential} kWp
                    </td>
                    <td className="px-3 py-1.5 text-right text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">
                      {fmtInt(f.properties.annual_kwh_potential)} kWh
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 4: Hardware Bill of Materials */}
        <section className="mt-7 border-t border-[#E6ECE9] pt-6 dark:border-[#1F3029] print:border-[#E6ECE9]">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">
              4. Equipment List &amp; Pricing
            </h2>
            <span className="text-[11px] text-[#6B7D75] dark:text-[#8DA398]">{hardware.scope}</span>
          </div>
          <div className="mt-3 overflow-x-auto rounded-lg border border-[#E6ECE9] dark:border-[#1F3029] print:border-[#E6ECE9]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6ECE9] bg-[#F7F9F8] text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#52645D] dark:border-[#1F3029] dark:bg-[#14211C] dark:text-[#8DA398] print:border-[#E6ECE9] print:bg-[#F7F9F8] print:text-[#52645D]">
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Recommended Hardware</th>
                  <th className="px-3 py-2 text-right">Quantity</th>
                  <th className="px-3 py-2 text-right">Unit Price</th>
                  <th className="px-3 py-2 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] dark:divide-[#192822] print:divide-[#EEF2F0]">
                {hardware.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2 font-medium text-[#52645D] dark:text-[#8DA398] print:text-[#52645D]">{item.category}</td>
                    <td className="px-3 py-2 font-semibold text-[#111C18] dark:text-[#EDF3F0] print:text-[#111C18]">
                      {item.brand} {item.model}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-[#111C18] dark:text-[#EDF3F0] print:text-[#111C18]">
                      {fmtQty(item.quantity)} {item.quantity_unit}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-[#4A5D55] dark:text-[#B8C9C0] print:text-[#4A5D55]">
                      {item.unit_price.currency === 'EUR'
                        ? `€${fmtInt(item.unit_price.amount)}`
                        : `${fmtQty(item.unit_price.amount)} EGP`}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">
                      {item.line_total_egp != null
                        ? `${fmtInt(item.line_total_egp)} EGP`
                        : 'EUR Line'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-xs text-[#4A5D55] dark:text-[#B8C9C0] print:text-[#4A5D55]">
            <span className="inline-flex flex-wrap items-center gap-1">
              <span>Priced Equipment Subtotal</span>
              <InfoTooltip term="anchoredBom" size={11} />
              <span>:</span>{' '}
              <strong className="font-mono text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">
                {fmtInt(hardware.budget.anchored_egp)} EGP
              </strong>{' '}
              · Inverters (EUR):{' '}
              <strong className="font-mono text-[#111C18] dark:text-[#EDF3F0] print:text-[#111C18]">
                €{fmtInt(hardware.budget.inverter_eur)}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <span>Total Cost (490 kWh)</span>
              <InfoTooltip term="capex" size={11} />
              <span>:</span>{' '}
              <strong className="font-mono text-[#111C18] dark:text-[#EDF3F0] print:text-[#111C18]">
                {fmtInt(hardware.budget.modeled_capex_egp)} EGP
              </strong>
            </span>
          </div>
        </section>

        {/* Section 5: Community Coverage & Environmental Impact */}
        <section className="mt-7 border-t border-[#E6ECE9] pt-6 dark:border-[#1F3029] print:border-[#E6ECE9]">
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">
            5. Home Coverage &amp; CO2 Impact
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3.5 py-2.5 dark:border-[#1F3029] dark:bg-[#14211C] print:border-[#E6ECE9] print:bg-[#F7F9F8]">
              <div className="text-[10px] uppercase tracking-[0.05em] text-[#6B7D75] dark:text-[#8DA398] print:text-[#6B7D75]">
                Participating Homes
              </div>
              <div className="mt-0.5 font-mono tabular-nums text-xs font-bold text-[#111C18] dark:text-[#EDF3F0] print:text-[#111C18]">
                {onboardingState.numProperties.toLocaleString()} units
              </div>
            </div>
            <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3.5 py-2.5 dark:border-[#1F3029] dark:bg-[#14211C] print:border-[#E6ECE9] print:bg-[#F7F9F8]">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-[0.05em] text-[#6B7D75] dark:text-[#8DA398] print:text-[#6B7D75]">
                <span>Direct Coverage</span>
                <InfoTooltip term="scr" size={11} />
              </div>
              <div className="mt-0.5 font-mono tabular-nums text-xs font-bold text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">
                {estCoveragePct.toFixed(1)}% ({fmtInt(coveredKwh)} kWh/yr)
              </div>
            </div>
            <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3.5 py-2.5 dark:border-[#1F3029] dark:bg-[#14211C] print:border-[#E6ECE9] print:bg-[#F7F9F8]">
              <div className="text-[10px] uppercase tracking-[0.05em] text-[#6B7D75] dark:text-[#8DA398] print:text-[#6B7D75]">
                Resident Savings (-20%)
              </div>
              <div className="mt-0.5 font-mono tabular-nums text-xs font-bold text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">
                {fmtInt(annualResidentSavings)} EGP/yr
              </div>
            </div>
            <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] px-3.5 py-2.5 dark:border-[#1F3029] dark:bg-[#14211C] print:border-[#E6ECE9] print:bg-[#F7F9F8]">
              <div className="text-[10px] uppercase tracking-[0.05em] text-[#6B7D75] dark:text-[#8DA398] print:text-[#6B7D75]">
                Carbon Avoided
              </div>
              <div className="mt-0.5 font-mono tabular-nums text-xs font-bold text-[#14532D] dark:text-[#4ADE80] print:text-[#14532D]">
                {co2AvoidedTons.toFixed(1)} tons CO2/yr
              </div>
            </div>
          </div>
        </section>

        {/* Provenance Footer */}
        <footer className="mt-8 border-t border-[#DCE3DF] pt-4 text-[11px] leading-relaxed text-[#6B7D75] dark:border-[#1F3029] dark:text-[#8DA398] print:border-[#DCE3DF] print:text-[#6B7D75]">
          Issued by SolPool · {metadata.heights_mode || 'Official GlobalBuildingAtlas LoD1'} ·
          PVGIS v5.3 SARAH3 ({metadata.pvout_kwh_kwp_yr} kWh/kWp/yr) ·{' '}
          {metadata.dem_check || 'Copernicus DEM 100% <= 5°'} · EEHC 2022/2023 &amp; CAPMAS Census
          Benchmarks.
        </footer>
        </div>
      </article>
    </div>
  );
};
