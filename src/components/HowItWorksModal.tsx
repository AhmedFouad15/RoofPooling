import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import { useTheme } from '../lib/themeContext';

interface HowItWorksModalProps {
  open: boolean;
  onClose: () => void;
}

export const HowItWorksModal: React.FC<HowItWorksModalProps> = ({ open, onClose }) => {
  const { isDark } = useTheme();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const svgColors = isDark
    ? {
        trenchLine: '#293E35',
        trenchFill: '#14211C',
        trenchText: '#8DA398',
        sunCore: '#FBBF24',
        offTakerFill: '#101A16',
        offTakerStroke: '#3B82F6',
        offTakerRoof: '#182620',
        offTakerWin: '#14211C',
        offTakerWinStroke: '#293E35',
        offTakerTitle: '#60A5FA',
        offTakerSub: '#8DA398',
        brandText: '#4ADE80',
        hostFill: '#132A1E',
        hostStroke: '#22C55E',
        hostWin: '#101A16',
        hostWinStroke: '#1F4A33',
        hostSub: '#B8C9C0',
        bessFill: '#2A2112',
        bessStroke: '#F59E0B',
        bessTitle: '#FCD34D',
        bessSub: '#D6B87A',
        chargeFlow: '#4ADE80',
        distFlow: '#60A5FA',
      }
    : {
        trenchLine: '#CFD8D3',
        trenchFill: '#EAF0ED',
        trenchText: '#4A5D55',
        sunCore: '#D97706',
        offTakerFill: '#FFFFFF',
        offTakerStroke: '#2563EB',
        offTakerRoof: '#F1F5F3',
        offTakerWin: '#F1F5F3',
        offTakerWinStroke: '#CFD8D3',
        offTakerTitle: '#1D4ED8',
        offTakerSub: '#52645D',
        brandText: '#14532D',
        hostFill: '#F3F8F5',
        hostStroke: '#14532D',
        hostWin: '#FFFFFF',
        hostWinStroke: '#B8D4C2',
        hostSub: '#3C4F47',
        bessFill: '#FFFBEB',
        bessStroke: '#D97706',
        bessTitle: '#92400E',
        bessSub: '#6B7D75',
        chargeFlow: '#14532D',
        distFlow: '#2563EB',
      };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1F14]/55 p-4 sm:p-6 backdrop-blur-xs dark:bg-black/70"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-[840px] overflow-y-auto rounded-2xl border border-[#DCE3DF] bg-white p-6 shadow-2xl dark:border-[#1F3029] dark:bg-[#101A16]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E6ECE9] pb-4 dark:border-[#1F3029]">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#14532D] dark:text-[#4ADE80]">
              How Solpool Works
            </div>
            <h2 id="how-it-works-title" className="mt-1 font-display text-xl font-bold text-[#111C18] dark:text-[#EDF3F0]">
              How Shared Rooftop Solar &amp; Batteries Work
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#52645D] dark:text-[#8DA398]">
              Shaded roofs stay empty while sunny neighboring roofs power one shared battery—cutting
              electricity bills by 20% with 0 EGP upfront.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-[#DCE3DF] bg-[#F7F9F8] p-1.5 text-[#52645D] transition-colors hover:border-[#14532D]/40 hover:text-[#111C18] cursor-pointer dark:border-[#293E35] dark:bg-[#14211C] dark:text-[#8DA398] dark:hover:border-[#4ADE80]/40 dark:hover:text-[#EDF3F0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean Architectural SVG Diagram */}
        <div className="mt-5 rounded-xl border border-[#DCE3DF] bg-[#F7F9F8] p-4 dark:border-[#1F3029] dark:bg-[#0A110E]">
          <svg
            viewBox="0 0 760 285"
            className="h-auto w-full"
            role="img"
            aria-label="Diagram showing a sunny solar host roof charging a shared liquid-cooled LFP battery cabinet that distributes clean evening electricity to neighboring homes"
          >
            <defs>
              <linearGradient id="spSunGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.05" />
              </linearGradient>
              <linearGradient id="spPvPanel" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#14532D" />
                <stop offset="100%" stopColor="#166534" />
              </linearGradient>
              <linearGradient id="spBessGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
            </defs>

            {/* Street Corridor */}
            <line x1="24" y1="242" x2="736" y2="242" stroke={svgColors.trenchLine} strokeWidth="2" />
            <rect x="24" y="242" width="712" height="28" rx="4" fill={svgColors.trenchFill} />
            <text
              x="380"
              y="260"
              textAnchor="middle"
              fill={svgColors.trenchText}
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              SHARED UNDERGROUND STREET CABLE (SAFE VOLTAGE DROP &lt;= 3.0%)
            </text>

            {/* Sun Orb */}
            <circle cx="380" cy="36" r="26" fill="url(#spSunGlow)" />
            <circle cx="380" cy="36" r="13" fill={svgColors.sunCore} />
            <line x1="380" y1="53" x2="380" y2="79" stroke={svgColors.sunCore} strokeWidth="1.5" strokeDasharray="3 3" />
            <line x1="364" y1="49" x2="346" y2="77" stroke={svgColors.sunCore} strokeWidth="1.5" strokeDasharray="3 3" />
            <line x1="396" y1="49" x2="414" y2="77" stroke={svgColors.sunCore} strokeWidth="1.5" strokeDasharray="3 3" />

            {/* Building A: Shaded Off-Taker */}
            <g transform="translate(55, 118)">
              <polygon points="-14,-8 42,-8 12,30 -14,30" fill="#DC2626" opacity={isDark ? '0.2' : '0.1'} />
              <rect x="0" y="22" width="132" height="102" rx="6" fill={svgColors.offTakerFill} stroke={svgColors.offTakerStroke} strokeWidth="1.5" />
              <rect x="10" y="10" width="112" height="12" rx="3" fill={svgColors.offTakerRoof} stroke="#DC2626" strokeWidth="1.1" />
              <rect x="20" y="2" width="18" height="8" rx="1.5" fill="#94A3B8" />
              <rect x="92" y="0" width="14" height="10" rx="2" fill="#94A3B8" />
              <rect x="18" y="42" width="26" height="20" rx="2" fill={svgColors.offTakerWin} stroke={svgColors.offTakerWinStroke} />
              <rect x="54" y="42" width="26" height="20" rx="2" fill={svgColors.offTakerWin} stroke={svgColors.offTakerWinStroke} />
              <rect x="90" y="42" width="24" height="20" rx="2" fill={svgColors.offTakerWin} stroke={svgColors.offTakerWinStroke} />
              <text x="66" y="86" textAnchor="middle" fill={svgColors.offTakerTitle} fontSize="11" fontWeight="700" fontFamily="DM Sans, sans-serif">
                Villa A · Off-Taker
              </text>
              <text x="66" y="101" textAnchor="middle" fill={svgColors.offTakerSub} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                Roof Empty · 0 EGP HW
              </text>
              <text x="66" y="115" textAnchor="middle" fill={svgColors.brandText} fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                -20% Electricity Bill
              </text>
            </g>

            {/* Building B: Sunny Solar Host */}
            <g transform="translate(306, 92)">
              <rect x="0" y="34" width="148" height="116" rx="6" fill={svgColors.hostFill} stroke={svgColors.hostStroke} strokeWidth="1.8" />
              <polygon points="10,32 24,12 136,12 126,32" fill="url(#spPvPanel)" stroke="#86EFAC" strokeWidth="1" />
              <line x1="48" y1="12" x2="38" y2="32" stroke="#D1FAE5" strokeOpacity="0.45" strokeWidth="1" />
              <line x1="78" y1="12" x2="68" y2="32" stroke="#D1FAE5" strokeOpacity="0.45" strokeWidth="1" />
              <line x1="108" y1="12" x2="98" y2="32" stroke="#D1FAE5" strokeOpacity="0.45" strokeWidth="1" />
              <line x1="17" y1="22" x2="131" y2="22" stroke="#D1FAE5" strokeOpacity="0.45" strokeWidth="1" />
              <rect x="18" y="54" width="30" height="22" rx="2" fill={svgColors.hostWin} stroke={svgColors.hostWinStroke} />
              <rect x="59" y="54" width="30" height="22" rx="2" fill={svgColors.hostWin} stroke={svgColors.hostWinStroke} />
              <rect x="100" y="54" width="30" height="22" rx="2" fill={svgColors.hostWin} stroke={svgColors.hostWinStroke} />
              <text x="74" y="101" textAnchor="middle" fill={svgColors.brandText} fontSize="11.5" fontWeight="700" fontFamily="DM Sans, sans-serif">
                Villa B · Sunny Host
              </text>
              <text x="74" y="117" textAnchor="middle" fill={svgColors.hostSub} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                Unshaded PV (1,877 kWh/kWp)
              </text>
              <text x="74" y="133" textAnchor="middle" fill={svgColors.brandText} fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                +10% PPA Credit · 0 CAPEX
              </text>
            </g>

            {/* Shared Liquid-Cooled BESS Cabinet */}
            <g transform="translate(505, 166)">
              <rect x="0" y="0" width="76" height="76" rx="7" fill={svgColors.bessFill} stroke={svgColors.bessStroke} strokeWidth="1.8" />
              <rect x="10" y="10" width="56" height="10" rx="2" fill="url(#spBessGrad)" />
              <rect x="10" y="25" width="56" height="10" rx="2" fill="url(#spBessGrad)" opacity="0.82" />
              <rect x="10" y="40" width="56" height="10" rx="2" fill="url(#spBessGrad)" opacity="0.65" />
              <text x="38" y="61" textAnchor="middle" fill={svgColors.bessTitle} fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                LIQUID LFP
              </text>
              <text x="38" y="71" textAnchor="middle" fill={svgColors.bessSub} fontSize="7.5" fontFamily="JetBrains Mono, monospace">
                29.6°C MAX
              </text>
            </g>

            {/* Building C: Shaded Off-Taker */}
            <g transform="translate(604, 118)">
              <polygon points="88,-8 146,-8 146,30 120,30" fill="#DC2626" opacity={isDark ? '0.2' : '0.1'} />
              <rect x="0" y="22" width="128" height="102" rx="6" fill={svgColors.offTakerFill} stroke={svgColors.offTakerStroke} strokeWidth="1.5" />
              <rect x="10" y="10" width="108" height="12" rx="3" fill={svgColors.offTakerRoof} stroke="#DC2626" strokeWidth="1.1" />
              <rect x="26" y="1" width="22" height="9" rx="1.5" fill="#94A3B8" />
              <rect x="16" y="42" width="25" height="20" rx="2" fill={svgColors.offTakerWin} stroke={svgColors.offTakerWinStroke} />
              <rect x="52" y="42" width="25" height="20" rx="2" fill={svgColors.offTakerWin} stroke={svgColors.offTakerWinStroke} />
              <rect x="88" y="42" width="24" height="20" rx="2" fill={svgColors.offTakerWin} stroke={svgColors.offTakerWinStroke} />
              <text x="64" y="86" textAnchor="middle" fill={svgColors.offTakerTitle} fontSize="11" fontWeight="700" fontFamily="DM Sans, sans-serif">
                Villa C · Off-Taker
              </text>
              <text x="64" y="101" textAnchor="middle" fill={svgColors.offTakerSub} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                Roof Empty · 0 EGP HW
              </text>
              <text x="64" y="115" textAnchor="middle" fill={svgColors.brandText} fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                -20% Electricity Bill
              </text>
            </g>

            {/* Generation Flow */}
            <path
              d="M 454 148 Q 498 118 538 164"
              fill="none"
              stroke={svgColors.chargeFlow}
              strokeWidth="2.8"
              className="rp-flow-line"
            />
            <text x="508" y="128" textAnchor="middle" fill={svgColors.chargeFlow} fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              DAYTIME SOLAR CHARGE
            </text>

            {/* Distribution Flow */}
            <path d="M 582 204 L 604 204" fill="none" stroke={svgColors.distFlow} strokeWidth="2.5" className="rp-flow-line-slow" />
            <path
              d="M 543 242 L 543 250 L 121 250 L 121 242"
              fill="none"
              stroke={svgColors.distFlow}
              strokeWidth="2.4"
              className="rp-flow-line-slow"
            />
            <path d="M 380 250 L 380 242" fill="none" stroke={svgColors.distFlow} strokeWidth="2.4" className="rp-flow-line-slow" />
            <text x="242" y="236" textAnchor="middle" fill={svgColors.offTakerTitle} fontSize="9" fontWeight="600" fontFamily="JetBrains Mono, monospace">
              EVENING POWER DELIVERY (5 PM–11 PM PEAK)
            </text>
          </svg>
        </div>

        {/* 3-Step Summary */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] p-3.5 dark:border-[#1F3029] dark:bg-[#14211C]">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#14532D] dark:text-[#4ADE80]">
              01 · Pick the Sunniest Roofs
            </div>
            <div className="mt-1 font-display font-bold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
              <span>3D Shade Check</span>
              <InfoTooltip term="shadingLoss" />
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[#52645D] dark:text-[#8DA398]">
              Solar panels only go on open, sunny roofs—never on shaded ones that waste money.
            </p>
          </div>
          <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] p-3.5 dark:border-[#1F3029] dark:bg-[#14211C]">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#B45309] dark:text-[#FBBF24]">
              02 · Share One Battery
            </div>
            <div className="mt-1 font-display font-bold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
              <span>Roadside Battery · 18-Yr Life</span>
              <InfoTooltip term="liquidCooling" />
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[#52645D] dark:text-[#8DA398]">
              One liquid-cooled battery replaces hot home batteries and cuts evening grid peaks by
              25%–36%.
            </p>
          </div>
          <div className="rounded-lg border border-[#E6ECE9] bg-[#F7F9F8] p-3.5 dark:border-[#1F3029] dark:bg-[#14211C]">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#1D4ED8] dark:text-[#60A5FA]">
              03 · Save With 0 EGP Upfront
            </div>
            <div className="mt-1 font-display font-bold text-[#111C18] dark:text-[#EDF3F0] flex items-center">
              <span>-20% Bill · EaaS Model</span>
              <InfoTooltip term="eaas" />
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[#52645D] dark:text-[#8DA398]">
              An investor pays for the equipment under Egypt’s &lt;500 kW rule. Residents save 20%
              monthly and roof hosts earn an extra 10% credit.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
