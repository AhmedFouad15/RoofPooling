import React, { useEffect } from 'react';
import { Building2, Check, Compass, Lock, ShieldCheck, X } from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import type { GlossaryKey } from '../data/glossary';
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
  glossaryTerm?: GlossaryKey;
  subtitle: string;
  scopeNote: string;
  locked: boolean;
  icon: React.FC<{ className?: string }>;
  capabilities: string[];
  cta: string;
}

const ROLE_CARDS: RoleCardSpec[] = [
  {
    role: 'compound_rep',
    title: 'Compound Manager (HOA)',
    glossaryTerm: 'hoa',
    subtitle: 'Manage one compound & resident sign-ups',
    scopeNote: 'Access: Al Dyar Compound only',
    locked: true,
    icon: Building2,
    capabilities: [
      'View Al Dyar Compound (894 roofs · 26 solar roofs · 493.2 kWp)',
      'Estimate resident sign-ups and monthly electricity savings',
      'Check shared battery safety distances and local clearances',
      'Preview daily solar & evening battery schedule (summer vs. winter)',
    ],
    cta: 'Open HOA View',
  },
  {
    role: 'developer',
    title: 'Real Estate Developer',
    subtitle: 'Plan solar for your own properties',
    scopeNote: 'Access: Owned sites only',
    locked: true,
    icon: Compass,
    capabilities: [
      '4 site scales: Single House, 3 Villas, 10 Buildings & Full Compound',
      'Citywide District Map stays locked (Solar Planner role only)',
      'See how much evening peak grid load is cut (-25.1% / -111.6 kW)',
      'Explore battery sizing, cable safety, and 25-year project returns',
    ],
    cta: 'Open Developer View',
  },
  {
    role: 'solar_company',
    title: 'Solar Planner (EPC · Full Access)',
    glossaryTerm: 'epc',
    subtitle: 'Full citywide scanning & engineering tools',
    scopeNote: 'Access: All New Cairo sites & tools',
    locked: false,
    icon: ShieldCheck,
    capabilities: [
      'Full access including the 1,491-roof District Map (20.5 MWp)',
      'Click roofs or draw an area to build your own custom solar group',
      'Filter roofs by sun score, shade, and size + auto-pick under 500 kW',
      'Full equipment list, side-by-side compare, and printable reports',
    ],
    cta: 'Open Full Workspace',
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1F14]/55 p-4 sm:p-6 backdrop-blur-xs dark:bg-black/70"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-[1040px] overflow-y-auto rounded-2xl border border-[#DCE3DF] bg-white p-6 shadow-2xl dark:border-[#1F3029] dark:bg-[#101A16]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E6ECE9] pb-4 dark:border-[#1F3029]">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#14532D] dark:text-[#4ADE80]">
              Workspace Role
            </div>
            <h2 id="role-portal-title" className="mt-1 font-display text-xl font-bold text-[#111C18] dark:text-[#EDF3F0]">
              Choose Your Role
            </h2>
            <p className="mt-1 text-xs text-[#52645D] dark:text-[#8DA398]">
              Pick the view that matches your job. You can switch roles anytime from the top bar.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workspace selector"
            className="rounded-lg border border-[#DCE3DF] bg-[#F7F9F8] p-1.5 text-[#52645D] transition-colors hover:border-[#14532D]/40 hover:text-[#111C18] cursor-pointer dark:border-[#293E35] dark:bg-[#14211C] dark:text-[#8DA398] dark:hover:border-[#4ADE80]/40 dark:hover:text-[#EDF3F0]"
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
                className={`flex flex-col rounded-xl border p-4 transition-colors ${
                  isCurrent
                    ? 'border-[#14532D] bg-[#F3F8F5] dark:border-[#22C55E] dark:bg-[#132A1E]'
                    : 'border-[#DCE3DF] bg-white hover:border-[#B8CBC1] dark:border-[#1F3029] dark:bg-[#14211C] dark:hover:border-[#293E35]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                      isCurrent
                        ? 'bg-[#14532D] text-white dark:bg-[#22C55E] dark:text-[#04140A]'
                        : 'bg-[#ECF3EE] text-[#14532D] dark:bg-[#182620] dark:text-[#4ADE80]'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="flex items-center gap-1 font-mono text-[10px] font-medium text-[#52645D] dark:text-[#8DA398]">
                    {card.locked ? <Lock className="h-3 w-3 text-[#7A8B84] dark:text-[#8DA398]" /> : null}
                    <span>{isCurrent ? 'ACTIVE' : card.locked ? 'LIMITED' : 'FULL ACCESS'}</span>
                  </div>
                </div>

                <h3 className="mt-3 font-display text-[15px] font-bold leading-snug text-[#111C18] dark:text-[#EDF3F0] flex items-center">
                  <span>{card.title}</span>
                  {card.glossaryTerm && <InfoTooltip term={card.glossaryTerm} />}
                </h3>
                <p className="mt-0.5 text-[11.5px] text-[#5B6E66] dark:text-[#8DA398]">{card.subtitle}</p>

                <div className="mt-2.5 border-y border-[#E6ECE9] py-1.5 font-mono text-[10px] font-medium text-[#14532D] dark:border-[#1F3029] dark:text-[#4ADE80]">
                  {card.scopeNote}
                </div>

                <ul className="mt-3 flex-1 space-y-2 text-[11.5px] leading-snug text-[#33413B] dark:text-[#B8C9C0]">
                  {card.capabilities.map((cap) => (
                    <li key={cap} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14532D] dark:text-[#4ADE80]" />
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
                    card.role === 'solar_company' || isCurrent
                      ? 'bg-[#14532D] text-white hover:bg-[#166534] dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]'
                      : 'border border-[#D8E2DC] bg-[#F7F9F8] text-[#111C18] hover:border-[#14532D]/40 hover:bg-[#ECF3EE] dark:border-[#293E35] dark:bg-[#101A16] dark:text-[#EDF3F0] dark:hover:border-[#4ADE80]/40 dark:hover:bg-[#182620]'
                  }`}
                >
                  {card.cta}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6ECE9] pt-3 font-mono text-[10px] text-[#6B7D75] dark:border-[#1F3029] dark:text-[#8DA398]">
          <span className="inline-flex items-center">
            Real 3D Building &amp; Sunlight Data (New Cairo · 1,877 kWh/kWp/yr)
            <InfoTooltip term="dataProvenance" size={12} />
          </span>
          <span>Egypt Electricity Tariff &amp; Household Benchmarks</span>
        </div>
      </div>
    </div>
  );
};
