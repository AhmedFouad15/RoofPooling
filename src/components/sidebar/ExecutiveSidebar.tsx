import React from 'react';
import type { ScenarioData, ScenariosPayload, UserRole } from '../../types/geospatial';
import { OverviewTab } from './OverviewTab';
import { DispatchSizingTab } from './DispatchSizingTab';
import { IecSitingAuditTab } from './IecSitingAuditTab';
import { EaasCalculatorTab } from './EaasCalculatorTab';

export type SidebarTabKey = 'overview' | 'dispatch' | 'iec' | 'eaas';

interface ExecutiveSidebarProps {
  scenario: ScenarioData;
  metadata: ScenariosPayload['metadata'];
  activeTab: SidebarTabKey;
  onChangeTab: (tab: SidebarTabKey) => void;
  activeRole: UserRole;
}

const TABS: { key: SidebarTabKey; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'dispatch', label: 'Dispatch & Sizing' },
  { key: 'iec', label: 'IEC Siting' },
  { key: 'eaas', label: 'EaaS & Bill' },
];

const ROLE_SCOPE_BANNER: Record<UserRole, string | null> = {
  solar_company: null,
  compound_rep: 'Compound Representative Access · Scoped strictly to Al Dyar Compound (894 roofs)',
  developer: 'Real Estate Developer Access · Scoped strictly to 5th Settlement Parcel (597 roofs)',
};

export const ExecutiveSidebar: React.FC<ExecutiveSidebarProps> = ({
  scenario,
  metadata,
  activeTab,
  onChangeTab,
  activeRole,
}) => {
  const scopeNote = ROLE_SCOPE_BANNER[activeRole];

  return (
    <aside className="fixed top-[14px] right-4 bottom-4 z-20 flex w-[400px] flex-col rounded-xl border border-slate-400/20 bg-[#0F1724]/92 shadow-[0_16px_40px_rgba(0,0,0,0.52)] backdrop-blur-md">
      {/* Persistent Top Header */}
      <div className="shrink-0 border-b border-slate-400/18 px-4 pt-4 pb-3">
        <div className="inline-block rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.1em] text-emerald-400 uppercase">
          {scenario.scale_tag}
        </div>
        <h1 className="mt-1.5 text-[17.5px] font-extrabold leading-snug text-white">
          {scenario.title}
        </h1>
        <p className="mt-1 text-[11.5px] leading-relaxed text-slate-400">
          {scenario.subtitle}
        </p>

        {scopeNote && (
          <div className="mt-2 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-medium text-cyan-200">
            {scopeNote}
          </div>
        )}

        {/* 4 Compact Tabs */}
        <div
          role="tablist"
          aria-label="Analytics Tabs"
          className="mt-3 grid grid-cols-4 gap-1 rounded-lg border border-slate-800 bg-[#0B111B]/90 p-1"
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
                    ? 'bg-emerald-500/20 text-white border border-emerald-500/45'
                    : 'text-slate-400 border border-transparent hover:text-slate-200'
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
        {activeTab === 'overview' && <OverviewTab scenario={scenario} metadata={metadata} />}
        {activeTab === 'dispatch' && <DispatchSizingTab />}
        {activeTab === 'iec' && <IecSitingAuditTab activeScenarioKey={scenario.key} />}
        {activeTab === 'eaas' && <EaasCalculatorTab />}
      </div>
    </aside>
  );
};
