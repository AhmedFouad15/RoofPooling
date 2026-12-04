import React from 'react';
import { Building2, ChevronDown, Compass, Crosshair, HelpCircle, Lock, Satellite, ShieldCheck, Zap } from 'lucide-react';
import type { UserRole } from '../types/geospatial';

export interface ScaleTabItem {
  key: string;
  label: string;
  locked?: boolean;
}

interface FloatingControlBarProps {
  activeRole: UserRole;
  onOpenRoleModal: () => void;
  scales: ScaleTabItem[];
  activeScaleKey: string;
  onSelectScale: (key: string) => void;
  showSatellite: boolean;
  onToggleSatellite: () => void;
  showArcs: boolean;
  onToggleArcs: () => void;
  onOpenHowItWorks: () => void;
  analyzerOpen: boolean;
  onToggleAnalyzer: () => void;
  compoundRoleFilter: string;
  onChangeCompoundRoleFilter: (filter: string) => void;
}

const ROLE_META: Record<
  UserRole,
  { label: string; badgeClass: string; icon: React.FC<{ className?: string }> }
> = {
  solar_company: {
    label: 'Solar EPC (Full Access)',
    badgeClass: 'border-emerald-500/45 bg-emerald-500/12 text-emerald-200 hover:border-emerald-400',
    icon: ShieldCheck,
  },
  compound_rep: {
    label: 'HOA Rep (Al Dyar)',
    badgeClass: 'border-blue-500/45 bg-blue-500/12 text-blue-200 hover:border-blue-400',
    icon: Building2,
  },
  developer: {
    label: 'Developer (4 Sites)',
    badgeClass: 'border-amber-500/45 bg-amber-500/12 text-amber-200 hover:border-amber-400',
    icon: Compass,
  },
};

export const FloatingControlBar: React.FC<FloatingControlBarProps> = ({
  activeRole,
  onOpenRoleModal,
  scales,
  activeScaleKey,
  onSelectScale,
  showSatellite,
  onToggleSatellite,
  showArcs,
  onToggleArcs,
  onOpenHowItWorks,
  analyzerOpen,
  onToggleAnalyzer,
  compoundRoleFilter,
  onChangeCompoundRoleFilter,
}) => {
  const activeRoleMeta = ROLE_META[activeRole];
  const RoleIcon = activeRoleMeta.icon;

  return (
    <header className="fixed top-[14px] left-4 right-[428px] z-20 flex flex-wrap items-center gap-2.5 rounded-[10px] border border-slate-400/20 bg-[#0F1724]/92 px-3.5 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.48)] backdrop-blur-md">
      {/* Brand Block */}
      <div className="flex flex-col border-r border-slate-400/20 pr-3 shrink-0">
        <span className="text-[14px] font-extrabold tracking-[0.06em] text-white leading-tight whitespace-nowrap">
          ROOF POOLING
        </span>
        <span className="text-[10px] font-semibold tracking-[0.08em] text-emerald-400 uppercase leading-tight whitespace-nowrap mt-0.5">
          GIW26 Track 2 • New Cairo
        </span>
      </div>

      {/* 5-Scale Switcher Tabs (or Compound Roof Role Filter when locked to Compound Rep) */}
      <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
        {scales.map((tab) => {
          const isActive = activeScaleKey === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              disabled={tab.locked}
              title={tab.locked ? 'Restricted to Solar EPC SaaS role' : tab.label}
              onClick={() => !tab.locked && onSelectScale(tab.key)}
              className={`flex items-center gap-1 rounded-[7px] border px-2.5 py-1.5 text-[11.5px] font-semibold transition-all whitespace-nowrap shrink-0 ${
                tab.locked
                  ? 'border-slate-800 bg-slate-900/40 text-slate-600 cursor-not-allowed'
                  : isActive
                  ? 'border-emerald-500 bg-emerald-500/20 text-white cursor-pointer'
                  : 'border-slate-400/20 bg-slate-800/75 text-slate-300 hover:border-emerald-500/50 hover:text-white cursor-pointer'
              }`}
            >
              {tab.locked && <Lock className="h-3 w-3 text-slate-600" />}
              <span>{tab.label}</span>
            </button>
          );
        })}

        {activeRole === 'compound_rep' && (
          <div className="ml-1 flex items-center gap-1 border-l border-slate-700/70 pl-2">
            {[
              { id: 'all', label: 'All (894)' },
              { id: 'pooled_host', label: 'Hosts (26)' },
              { id: 'offtaker', label: 'Off-Takers (823)' },
              { id: 'shaded_excluded', label: 'Shaded (45)' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onChangeCompoundRoleFilter(f.id)}
                className={`rounded-md border px-2 py-1 text-[10.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  compoundRoleFilter === f.id
                    ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-700/80 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Action Toggles & Role Workspace Portal Button */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenRoleModal}
          aria-label="Open Role Workspace Selector"
          title="Switch Role Workspace (HOA Rep, Developer, Solar EPC)"
          className={`flex items-center gap-1.5 rounded-[7px] border px-2.5 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${activeRoleMeta.badgeClass}`}
        >
          <RoleIcon className="h-3.5 w-3.5 shrink-0" />
          <span>{activeRoleMeta.label}</span>
          <ChevronDown className="h-3 w-3 opacity-75" />
        </button>

        {/* Solar EPC Area Selector Toggle */}
        {activeRole === 'solar_company' && (
          <button
            type="button"
            onClick={onToggleAnalyzer}
            title="Select any custom area on the map and run live Solar + BESS analysis"
            className={`flex items-center gap-1.5 rounded-[7px] border px-2.5 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
              analyzerOpen
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                : 'border-slate-400/20 bg-slate-800/75 text-slate-300 hover:border-emerald-500/50 hover:text-white'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>Analyze Area</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleSatellite}
          title="Ground-truth against Esri World Imagery"
          className={`flex items-center gap-1.5 rounded-[7px] border px-2.5 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
            showSatellite
              ? 'border-cyan-400 bg-cyan-500/20 text-sky-100'
              : 'border-slate-400/20 bg-slate-800/75 text-slate-300 hover:border-cyan-400/50 hover:text-white'
          }`}
        >
          <Satellite className="h-3.5 w-3.5" />
          <span>Esri Satellite</span>
        </button>

        <button
          type="button"
          onClick={onToggleArcs}
          title="Toggle 3D energy generation & distribution arcs"
          className={`flex items-center gap-1.5 rounded-[7px] border px-2.5 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
            showArcs
              ? 'border-cyan-400 bg-cyan-500/20 text-sky-100'
              : 'border-slate-400/20 bg-slate-800/75 text-slate-300 hover:border-cyan-400/50 hover:text-white'
          }`}
        >
          <Zap className="h-3.5 w-3.5" />
          <span>Energy Arcs</span>
        </button>

        <button
          type="button"
          onClick={onOpenHowItWorks}
          title="How Roof Pooling works — Carpooling for Rooftops"
          className="flex items-center gap-1.5 rounded-[7px] border border-amber-500/35 bg-amber-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 transition-all hover:border-amber-400 hover:bg-amber-500/20 hover:text-white whitespace-nowrap cursor-pointer"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          <span>How It Works</span>
        </button>
      </div>
    </header>
  );
};
