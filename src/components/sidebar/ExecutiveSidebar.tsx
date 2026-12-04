import React from 'react';
import { Check } from 'lucide-react';
import type {
  Role2AnalyticsPayload,
  Role2HardwarePayload,
  Role2SummaryPayload,
  ScenarioData,
  ScenariosPayload,
  UserRole,
} from '../../types/geospatial';
import { VERIFIED_HARDWARE_PAYLOAD } from '../../data/verifiedRole2Data';
import { OverviewTab } from './OverviewTab';
import { OnboardingCoverageTab, type OnboardingState } from './OnboardingCoverageTab';
import { DispatchSizingTab } from './DispatchSizingTab';
import { IecSitingAuditTab } from './IecSitingAuditTab';
import { EaasCalculatorTab } from './EaasCalculatorTab';
import { HardwareTab } from './HardwareTab';

export type SidebarTabKey = 'overview' | 'onboarding' | 'dispatch' | 'iec' | 'eaas' | 'hardware';

interface ExecutiveSidebarProps {
  scenario: ScenarioData;
  metadata: ScenariosPayload['metadata'];
  analyticsData?: Role2AnalyticsPayload | null;
  activeTab: SidebarTabKey;
  onChangeTab: (tab: SidebarTabKey) => void;
  activeRole: UserRole;
  role2Summary?: Role2SummaryPayload | null;
  role2Hardware?: Role2HardwarePayload | null;
  onboardingState: OnboardingState;
  onChangeOnboardingState: (next: OnboardingState) => void;
  availableSolarKwh: number;
  availableSolarSourceLabel: string;
  maxProperties: number;
}

const TABS: { key: SidebarTabKey; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'onboarding', label: 'Onboarding' },
  { key: 'dispatch', label: 'Dispatch' },
  { key: 'iec', label: 'IEC Siting' },
  { key: 'eaas', label: 'EaaS & Bill' },
  { key: 'hardware', label: 'Hardware' },
];

const ROLE_SCOPE_BANNER: Record<UserRole, string | null> = {
  solar_company: null,
  compound_rep: 'Compound Representative Access · Scoped strictly to Al Dyar Compound (894 roofs)',
  developer: 'Real Estate Developer Access · 4 Owned Scales (District Heatmap requires EPC seat)',
};

export const ExecutiveSidebar: React.FC<ExecutiveSidebarProps> = ({
  scenario,
  metadata,
  analyticsData,
  activeTab,
  onChangeTab,
  activeRole,
  role2Summary,
  role2Hardware,
  onboardingState,
  onChangeOnboardingState,
  availableSolarKwh,
  availableSolarSourceLabel,
  maxProperties,
}) => {
  const scopeNote = ROLE_SCOPE_BANNER[activeRole];
  const design = role2Summary?.al_dyar_recommended_design;
  const showDesign = !!design && scenario.key === 'al_dyar_compound';
  const liveMaxVdrop =
    analyticsData?.cableAudit?.sites?.al_dyar_compound?.cable_audit?.max_vdrop_pct ??
    design?.cable_audit.max_vdrop_pct ??
    2.46;

  return (
    <aside className="fixed top-[14px] right-4 bottom-4 z-20 flex w-[400px] flex-col overflow-hidden rounded-xl border border-slate-400/20 bg-[#0F1724]/94 shadow-[0_18px_44px_rgba(0,0,0,0.55)] backdrop-blur-md">
      {/* Persistent Top Header */}
      <div className="shrink-0 border-b border-slate-400/15 bg-gradient-to-b from-slate-800/25 to-transparent px-4 pt-4 pb-3">
        <div className="inline-block rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.1em] text-emerald-400 uppercase">
          {scenario.scale_tag}
        </div>

        <h1 className="mt-2 text-[17px] font-extrabold leading-[1.3] tracking-[-0.01em] text-white">
          {scenario.title}
        </h1>
        <p className="mt-1 text-[11.5px] leading-relaxed text-slate-400">
          {scenario.subtitle}
        </p>

        {scopeNote && (
          <div className="mt-2.5 rounded-md border border-cyan-500/25 bg-cyan-500/8 px-2.5 py-1.5 text-[10px] font-medium leading-relaxed text-cyan-200/95">
            {scopeNote}
          </div>
        )}

        {showDesign && design && (
          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            <div className="rounded-md border border-slate-700/70 bg-[#0B111B]/70 px-2 py-1.5">
              <p className="text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-500">Recommended</p>
              <p className="mt-0.5 font-mono text-[11px] font-bold text-slate-100">{design.pv_kwp} kWp</p>
              <p className="font-mono text-[9.5px] text-emerald-400/90">{design.bess_kwh} kWh BESS</p>
            </div>
            <div className="rounded-md border border-slate-700/70 bg-[#0B111B]/70 px-2 py-1.5">
              <p className="text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-500">IEC Audit</p>
              <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] font-bold text-slate-100">
                {design.cable_audit.max_vdrop_pct.toFixed(2)}%
                {design.cable_audit.iec_pass && <Check className="h-3 w-3 text-emerald-400" />}
              </p>
              <p className="text-[9.5px] text-slate-400">max ΔV</p>
            </div>
            <div className="rounded-md border border-slate-700/70 bg-[#0B111B]/70 px-2 py-1.5">
              <p className="text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-500">Economics</p>
              <p className="mt-0.5 font-mono text-[11px] font-bold text-amber-300">
                {design.economics_at_490kwh.full_eaas_irr_pct.toFixed(2)}%
              </p>
              <p className="text-[9.5px] text-slate-400">full EaaS IRR</p>
            </div>
          </div>
        )}

        {/* 6 Compact Tabs (Clean 2x3 Executive Grid) */}
        <div
          role="tablist"
          aria-label="Analytics Tabs"
          className="mt-3 grid grid-cols-3 gap-1 rounded-lg border border-slate-700/80 bg-[#0B111B]/90 p-1 shadow-inner shadow-black/20"
        >
          {TABS.map((t) => {
            const isActive = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onChangeTab(t.key)}
                className={`rounded-md px-1.5 py-1.5 text-[10.5px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'border border-emerald-500/45 bg-emerald-500/18 text-white shadow-[0_0_0_1px_rgba(16,185,129,0.08)]'
                    : 'border border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Tab Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3.5">
        {activeTab === 'overview' && (
          <OverviewTab scenario={scenario} metadata={metadata} analyticsData={analyticsData} />
        )}
        {activeTab === 'onboarding' && (
          <OnboardingCoverageTab
            state={onboardingState}
            onChangeState={onChangeOnboardingState}
            availableSolarKwh={availableSolarKwh}
            availableSolarSourceLabel={availableSolarSourceLabel}
            activeRole={activeRole}
            maxProperties={maxProperties}
          />
        )}
        {activeTab === 'dispatch' && <DispatchSizingTab analyticsData={analyticsData} />}
        {activeTab === 'iec' && (
          <IecSitingAuditTab activeScenarioKey={scenario.key} analyticsData={analyticsData} />
        )}
        {activeTab === 'eaas' && <EaasCalculatorTab analyticsData={analyticsData} />}
        {activeTab === 'hardware' && (
          <HardwareTab
            hardware={role2Hardware ?? VERIFIED_HARDWARE_PAYLOAD}
            scenarioKey={scenario.key}
            maxVdropPct={liveMaxVdrop}
          />
        )}
      </div>
    </aside>
  );
};
