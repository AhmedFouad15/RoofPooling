import React, { useEffect } from 'react';
import { Building2, Check, Compass, Lock, ShieldCheck, X } from 'lucide-react';
import type { UserRole } from '../types/geospatial';

interface RoleSelectionModalProps {
  open: boolean;
  activeRole: UserRole;
  onSelectRole: (role: UserRole) => void;
  onClose: () => void;
}

interface RoleCardSpec {
  role: UserRole;
  title: string;
  subtitle: string;
  scopeBadge: string;
  locked: boolean;
  accentBorder: string;
  accentText: string;
  accentBg: string;
  icon: React.FC<{ className?: string }>;
  capabilities: string[];
  cta: string;
}

const ROLE_CARDS: RoleCardSpec[] = [
  {
    role: 'compound_rep',
    title: 'Compound Representative (HOA)',
    subtitle: 'Single-Compound Operations & Resident Onboarding',
    scopeBadge: 'Scope: Al Dyar Compound Only (HOA Verified)',
    locked: true,
    accentBorder: 'border-blue-500/40 hover:border-blue-400',
    accentText: 'text-blue-400',
    accentBg: 'bg-blue-500/10',
    icon: Building2,
    capabilities: [
      'Locked to Al Dyar Compound (894 GBA roofs · 26 hosts · 493.2 kWp)',
      'EEHC / CAPMAS Resident Onboarding & Coverage Calculator',
      'Shared LFP Battery Hub Safety & Law 119/2008 Ch. 4 Audit',
      '24-Hour Water-Filling Peak Shaving Preview (Jul vs Dec 21)',
    ],
    cta: 'Enter HOA Portal',
  },
  {
    role: 'developer',
    title: 'Real Estate Developer',
    subtitle: 'Owned Project Parcels & Masterplan Sizing',
    scopeBadge: 'Scope: Owned Development Sites Only',
    locked: true,
    accentBorder: 'border-amber-500/40 hover:border-amber-400',
    accentText: 'text-amber-400',
    accentBg: 'bg-amber-500/10',
    icon: Compass,
    capabilities: [
      '4 Owned Scales: 1 House, 3 Houses, 10 Buildings & Al Dyar Master',
      'District Heatmap locked (requires Solar EPC SaaS seat)',
      'Site Demand Estimator (-25.1% / -111.6 kW peak reduction)',
      '0–1,000 kWh BESS Sizing, Thermal Audit, IEC Cables & EaaS IRR',
    ],
    cta: 'Enter Developer Portal',
  },
  {
    role: 'solar_company',
    title: 'Solar EPC Company (Full SaaS Admin)',
    subtitle: 'Citywide Multi-District Scanning · 15,000 EGP/mo Seat',
    scopeBadge: 'Scope: Full Greater Cairo SaaS Access',
    locked: false,
    accentBorder: 'border-emerald-500/50 hover:border-emerald-400',
    accentText: 'text-emerald-400',
    accentBg: 'bg-emerald-500/12',
    icon: ShieldCheck,
    capabilities: [
      'Unrestricted 5-scale access incl. 1,491-roof District Heatmap (20.5 MWp)',
      'Click any 3D roofs on map into Live Custom EPC Site Analyzer',
      'Quick filters (Score, Shading, Area) + Top-N < 500 kW auto-select',
      'All 5 Engineering Tabs + Export Site Audit JSON package',
    ],
    cta: 'Enter Solar EPC Admin',
  },
];

export const RoleSelectionModal: React.FC<RoleSelectionModalProps> = ({
  open,
  activeRole,
  onSelectRole,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-portal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060A11]/82 p-6 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1060px] rounded-2xl border border-slate-700/80 bg-[#0F1724]/98 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-emerald-400">
              Roof Pooling · GIW26 Track 2A (Solar PV) + Track 2B (Shared Liquid-Cooled LFP)
            </div>
            <h2 id="role-portal-title" className="mt-1 text-xl font-extrabold text-white">
              Select Role Workspace &amp; Geospatial Access Tier
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Each workspace enforces its real-world site permissions and engineering toolset. Switch roles anytime from the top control bar.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workspace selector"
            className="rounded-lg border border-slate-700/80 bg-slate-800/70 p-1.5 text-slate-400 transition-colors hover:border-slate-500 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {ROLE_CARDS.map((card) => {
            const Icon = card.icon;
            const isCurrent = activeRole === card.role;
            return (
              <div
                key={card.role}
                className={`flex flex-col rounded-xl border bg-[#131E30]/95 p-4 transition-all ${card.accentBorder} ${
                  isCurrent ? 'ring-1 ring-emerald-400/60' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.accentBg}`}>
                    <Icon className={`h-4.5 w-4.5 ${card.accentText}`} />
                  </div>
                  <div className="flex items-center gap-1 font-mono text-[9.5px] text-slate-400">
                    {card.locked ? <Lock className="h-3 w-3 text-slate-500" /> : null}
                    <span>{isCurrent ? 'ACTIVE' : card.locked ? 'SCOPED' : 'UNRESTRICTED'}</span>
                  </div>
                </div>

                <h3 className="mt-3 text-[15px] font-bold text-white leading-snug">
                  {card.title}
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-400">{card.subtitle}</p>

                <div
                  className={`mt-2.5 rounded-md border border-slate-700/70 ${card.accentBg} px-2.5 py-1 font-mono text-[10px] font-semibold ${card.accentText}`}
                >
                  {card.scopeBadge}
                </div>

                <ul className="mt-3 flex-1 space-y-2 text-[11.5px] leading-snug text-slate-300">
                  {card.capabilities.map((cap) => (
                    <li key={cap} className="flex items-start gap-2">
                      <Check className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${card.accentText}`} />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => {
                    onSelectRole(card.role);
                    onClose();
                  }}
                  className={`mt-4 w-full rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    card.role === 'solar_company'
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'border border-slate-600/80 bg-slate-800/90 text-white hover:border-slate-400 hover:bg-slate-700/90'
                  }`}
                >
                  {card.cta}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 font-mono text-[10px] text-slate-400">
          <span>Verified Data: Official GlobalBuildingAtlas LoD1 · PVGIS-SARAH3 (1,876.77 kWh/kWp/yr) · Copernicus DEM</span>
          <span>Benchmarks: EEHC 2022/2023 &amp; CAPMAS Census</span>
        </div>
      </div>
    </div>
  );
};
