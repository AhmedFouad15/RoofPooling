import React from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react';
import type {
  BuildingFeature,
  Role2AnalyticsPayload,
  Role2HardwarePayload,
  Role2SummaryPayload,
  ScenarioData,
  ScenariosPayload,
  UserRole,
} from '../types/geospatial';
import { VERIFIED_HARDWARE_PAYLOAD } from '../data/verifiedRole2Data';
import { InfoTooltip } from './InfoTooltip';
import { OverviewTab } from './sidebar/OverviewTab';
import { OnboardingCoverageTab, type OnboardingState } from './sidebar/OnboardingCoverageTab';
import { DispatchSizingTab } from './sidebar/DispatchSizingTab';
import { IecSitingAuditTab } from './sidebar/IecSitingAuditTab';
import { EaasCalculatorTab } from './sidebar/EaasCalculatorTab';
import { HardwareTab } from './sidebar/HardwareTab';

export type InspectorTabKey =
  | 'overview'
  | 'onboarding'
  | 'dispatch'
  | 'iec'
  | 'eaas'
  | 'hardware';

interface RightInspectorPanelProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  scenario: ScenarioData;
  metadata: ScenariosPayload['metadata'];
  analyticsData?: Role2AnalyticsPayload | null;
  role2Summary?: Role2SummaryPayload | null;
  role2Hardware?: Role2HardwarePayload | null;
  activeTab: InspectorTabKey;
  onChangeTab: (tab: InspectorTabKey) => void;
  activeRole: UserRole;
  pinnedBuilding: BuildingFeature | null;
  onClearPinnedBuilding: () => void;
  canEditPool: boolean;
  isPinnedInPool: boolean;
  onTogglePinnedInPool: (feature: BuildingFeature) => void;
  onboardingState: OnboardingState;
  onChangeOnboardingState: (next: OnboardingState) => void;
  availableSolarKwh: number;
  availableSolarSourceLabel: string;
  maxProperties: number;
}

const TABS: { key: InspectorTabKey; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'onboarding', label: 'Coverage' },
  { key: 'dispatch', label: 'Battery' },
  { key: 'iec', label: 'Cables' },
  { key: 'eaas', label: 'Savings' },
  { key: 'hardware', label: 'Hardware' },
];

function getBuildingRecommendation(p: BuildingFeature['properties']): {
  label: string;
  tone: string;
  note: string;
} {
  if (p.role === 'pooled_host' || p.role === 'high_roi' || (p.solar_score >= 72 && p.shading_loss_pct <= 10)) {
    return {
      label: 'Great Roof for Solar Panels',
      tone: 'text-[#14532D] dark:text-[#4ADE80]',
      note: 'Open, sunny roof that can host solar panels and share power with nearby buildings.',
    };
  }
  if (p.role === 'shaded_excluded' || p.role === 'shaded' || p.shading_loss_pct > 15) {
    return {
      label: 'Shared Member (Skip Panels)',
      tone: 'text-[#92400E] dark:text-[#FBBF24]',
      note: 'Nearby buildings block too much sunlight. Better to receive shared solar power with no roof panels.',
    };
  }
  return {
    label: 'Ready to Join Solar Pool',
    tone: 'text-[#1D4ED8] dark:text-[#60A5FA]',
    note: 'Can receive lower-cost solar and evening battery power from neighbors without installing panels.',
  };
}

export const RightInspectorPanel: React.FC<RightInspectorPanelProps> = ({
  collapsed,
  onToggleCollapse,
  scenario,
  metadata,
  analyticsData,
  role2Summary,
  role2Hardware,
  activeTab,
  onChangeTab,
  activeRole,
  pinnedBuilding,
  onClearPinnedBuilding,
  canEditPool,
  isPinnedInPool,
  onTogglePinnedInPool,
  onboardingState,
  onChangeOnboardingState,
  availableSolarKwh,
  availableSolarSourceLabel,
  maxProperties,
}) => {
  const liveMaxVdrop =
    scenario.numericMetrics?.maxVdropPct ??
    analyticsData?.cableAudit?.sites?.al_dyar_compound?.cable_audit?.max_vdrop_pct ??
    role2Summary?.al_dyar_recommended_design?.cable_audit.max_vdrop_pct ??
    2.46;

  return (
    <>
      {/* Floating reopen handle when collapsed */}
      {collapsed && (
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Open inspector panel"
          aria-label="Open right inspector panel"
          className="no-print absolute top-3 right-3 z-20 flex h-9 w-9 items-center justify-center rounded-lg border border-[#D8E2DC] bg-white/95 text-[#1E2925] shadow-sm hover:border-[#14532D]/40 hover:bg-[#ECF3EE] hover:text-[#14532D] cursor-pointer dark:border-[#293E35] dark:bg-[#101A16]/95 dark:text-[#DCE8E2] dark:hover:border-[#4ADE80]/40 dark:hover:bg-[#163324] dark:hover:text-[#4ADE80]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}

      {/* Collapsible Right Sidebar */}
      <aside
        aria-label="Building inspector and scenario analysis"
        className={`no-print relative z-20 flex h-full shrink-0 flex-col border-l border-[#E2E8E5] bg-white transition-[width,opacity] duration-200 ease-out dark:border-[#1F3029] dark:bg-[#101A16] ${
          collapsed ? 'w-0 overflow-hidden border-l-0 opacity-0' : 'w-[340px] lg:w-[390px] opacity-100'
        }`}
      >
        {/* Subtle Edge Collapse Chevron */}
        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse right panel"
            aria-label="Collapse right panel"
            className="absolute top-3 -left-3.5 z-30 flex h-7 w-7 items-center justify-center rounded-full border border-[#D8E2DC] bg-white text-[#52645D] shadow-sm hover:border-[#14532D]/40 hover:text-[#14532D] cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#9EB3A9] dark:hover:border-[#4ADE80]/40 dark:hover:text-[#4ADE80]"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Header & 6 Clean Segmented Tabs */}
        <div className="shrink-0 border-b border-[#E6ECE9] px-4 pt-4 pb-3 dark:border-[#1F3029]">
          <div className="text-[11px] font-medium text-[#52645D] dark:text-[#8DA398]">
            {scenario.scale_tag}
          </div>
          <h1 className="mt-0.5 font-display text-[17px] font-bold leading-snug text-[#111C18] dark:text-[#EDF3F0]">
            {scenario.title}
          </h1>
          <p className="mt-0.5 text-xs leading-relaxed text-[#64746E] dark:text-[#8DA398]">
            {scenario.subtitle}
          </p>

          <div
            role="tablist"
            aria-label="Inspector sections"
            className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-[#F1F5F3] p-1 dark:bg-[#182620]"
          >
            {TABS.map((t) => {
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeTab(t.key)}
                  className={`rounded-md px-2 py-1.5 text-[11.5px] font-medium whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-[#14532D] font-semibold shadow-xs dark:bg-[#101A16] dark:text-[#4ADE80]'
                      : 'text-[#52645D] hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:text-[#EDF3F0]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Inspector Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* Selected Building Inspector Section (when a building is clicked on the map) */}
          {pinnedBuilding && (
            <section className="rounded-lg border border-[#CFE0D5] bg-[#F5FAF7] p-3.5 dark:border-[#1F4A33] dark:bg-[#132A1E]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium text-[#14532D] dark:text-[#4ADE80]">
                    Selected Building
                  </div>
                  <h2 className="font-display text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
                    Building #{pinnedBuilding.properties.id}
                  </h2>
                  {pinnedBuilding.properties.gba_id && (
                    <div className="font-mono text-[10.5px] text-[#64746E] dark:text-[#8DA398]">
                      GBA {pinnedBuilding.properties.gba_id}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClearPinnedBuilding}
                  aria-label="Dismiss selected building"
                  className="rounded-md p-1 text-[#64746E] hover:bg-white hover:text-[#111C18] cursor-pointer dark:text-[#9EB3A9] dark:hover:bg-[#1A3527] dark:hover:text-[#EDF3F0]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Primary Metrics */}
              <div className="mt-3 grid grid-cols-2 gap-2 border-y border-[#DCE9E1] py-2.5 dark:border-[#1F4A33]">
                <div>
                  <div className="text-[10.5px] text-[#64746E] dark:text-[#8DA398] flex items-center">
                    <span>Solar Score</span>
                    <InfoTooltip term="solarScore" size={12} />
                  </div>
                  <div className="font-mono tabular-nums text-base font-bold text-[#14532D] dark:text-[#4ADE80]">
                    {pinnedBuilding.properties.solar_score}
                    <span className="text-xs font-normal text-[#64746E] dark:text-[#8DA398]"> / 100</span>
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[#64746E] dark:text-[#8DA398] flex items-center">
                    <span>Solar Potential</span>
                    <InfoTooltip term="kwp" size={12} />
                  </div>
                  <div className="font-mono tabular-nums text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
                    {pinnedBuilding.properties.kwp_potential} kWp
                  </div>
                  <div className="font-mono tabular-nums text-[10.5px] text-[#52645D] dark:text-[#9EB3A9]">
                    {Number(pinnedBuilding.properties.annual_kwh_potential).toLocaleString()} kWh/yr
                  </div>
                </div>
              </div>

              {/* Technical Roof Details */}
              <div className="mt-2.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#64746E] dark:text-[#8DA398] flex items-center">
                    <span>Usable Roof Space</span>
                    <InfoTooltip term="usableArea" size={12} />
                  </span>
                  <span className="font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0]">
                    {pinnedBuilding.properties.usable_m2} m² of {pinnedBuilding.properties.area_m2} m²
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64746E] dark:text-[#8DA398]">Building Height</span>
                  <span className="font-mono tabular-nums text-[#111C18] dark:text-[#EDF3F0]">
                    {pinnedBuilding.properties.height_m} m
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64746E] dark:text-[#8DA398] flex items-center">
                    <span>Annual Shading</span>
                    <InfoTooltip term="shadingLoss" size={12} />
                  </span>
                  <span className="font-mono tabular-nums text-[#92400E] dark:text-[#FBBF24]">
                    {pinnedBuilding.properties.shading_loss_pct}% avg
                    {pinnedBuilding.properties.winter_shading_pct != null
                      ? ` (Winter ${pinnedBuilding.properties.winter_shading_pct}% · Summer ${pinnedBuilding.properties.summer_shading_pct}%)`
                      : ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64746E] dark:text-[#8DA398] flex items-center">
                    <span>Yearly Power Use</span>
                    <InfoTooltip term="kwh" size={12} />
                  </span>
                  <span className="font-mono tabular-nums text-[#111C18] dark:text-[#EDF3F0]">
                    {Number(pinnedBuilding.properties.est_demand_kwh).toLocaleString()} kWh/yr
                  </span>
                </div>
              </div>

              {/* Recommendation */}
              {(() => {
                const rec = getBuildingRecommendation(pinnedBuilding.properties);
                return (
                  <div className="mt-3 border-t border-[#DCE9E1] pt-2.5 dark:border-[#1F4A33]">
                    <div className={`text-xs font-semibold ${rec.tone}`}>{rec.label}</div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
                      {rec.note}
                    </p>
                  </div>
                );
              })()}

              {/* Pool Action */}
              {canEditPool && (
                <button
                  type="button"
                  onClick={() => onTogglePinnedInPool(pinnedBuilding)}
                  className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
                    isPinnedInPool
                      ? 'border border-[#D8E2DC] bg-white text-[#1E2925] hover:text-[#DC2626] dark:border-[#293E35] dark:bg-[#101A16] dark:text-[#DCE8E2] dark:hover:text-[#F87171]'
                      : 'bg-[#14532D] text-white hover:bg-[#166534] dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]'
                  }`}
                >
                  {isPinnedInPool ? (
                    <>
                      <Minus className="h-3.5 w-3.5" />
                      <span>Remove from Custom Pool</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Building to Pool</span>
                    </>
                  )}
                </button>
              )}
            </section>
          )}

          {/* Active Inspector Tab Content */}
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
    </>
  );
};
