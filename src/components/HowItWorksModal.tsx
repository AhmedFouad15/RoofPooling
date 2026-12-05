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
            viewBox="0 0 840 340"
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
            <line x1="24" y1="256" x2="816" y2="256" stroke={svgColors.trenchLine} strokeWidth="2" />
            <rect x="24" y="256" width="792" height="30" rx="5" fill={svgColors.trenchFill} />
            <text
              x="420"
              y="275"
              textAnchor="middle"
              fill={svgColors.trenchText}
              fontSize="10.5"
              fontFamily="JetBrains Mono, monospace"
            >
              SHARED UNDERGROUND STREET CABLE (SAFE VOLTAGE DROP &lt;= 3.0%)
            </text>

            {/* Sun Orb */}
            <circle cx="350" cy="34" r="24" fill="url(#spSunGlow)" />
            <circle cx="350" cy="34" r="12" fill={svgColors.sunCore} />
            <line x1="350" y1="50" x2="350" y2="78" stroke={svgColors.sunCore} strokeWidth="1.5" strokeDasharray="3 3" />
            <line x1="335" y1="47" x2="318" y2="76" stroke={svgColors.sunCore} strokeWidth="1.5" strokeDasharray="3 3" />
            <line x1="365" y1="47" x2="382" y2="76" stroke={svgColors.sunCore} strokeWidth="1.5" strokeDasharray="3 3" />

            {/* Building A: Shaded Off-Taker (x=32..192, y=144..256) */}
            <g transform="translate(32, 122)">
              <polygon points="-10,-6 44,-6 14,28 -10,28" fill="#DC2626" opacity={isDark ? '0.2' : '0.1'} />
              <rect x="0" y="22" width="160" height="112" rx="6" fill={svgColors.offTakerFill} stroke={svgColors.offTakerStroke} strokeWidth="1.5" />
              <rect x="12" y="10" width="136" height="12" rx="3" fill={svgColors.offTakerRoof} stroke="#DC2626" strokeWidth="1.1" />
              <rect x="24" y="2" width="20" height="8" rx="1.5" fill="#94A3B8" />
              <rect x="114" y="0" width="16" height="10" rx="2" fill="#94A3B8" />
              <rect x="22" y="38" width="28" height="18" rx="2" fill={svgColors.offTakerWin} stroke={svgColors.offTakerWinStroke} />
              <rect x="66" y="38" width="28" height="18" rx="2" fill={svgColors.offTakerWin} stroke={svgColors.offTakerWinStroke} />
              <rect x="110" y="38" width="28" height="18" rx="2" fill={svgColors.offTakerWin} stroke={svgColors.offTakerWinStroke} />
              <text x="80" y="79" textAnchor="middle" fill={svgColors.offTakerTitle} fontSize="11.5" fontWeight="700" fontFamily="DM Sans, sans-serif">
                Villa A · Member
              </text>
              <text x="80" y="97" textAnchor="middle" fill={svgColors.offTakerSub} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                No Panels · 0 EGP Cost
              </text>
              <text x="80" y="115" textAnchor="middle" fill={svgColors.brandText} fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                -20% Electricity Bill
              </text>
            </g>

            {/* Building B: Sunny Solar Host (x=256..444, y=132..256) */}
            <g transform="translate(256, 98)">
              <rect x="0" y="34" width="188" height="124" rx="6" fill={svgColors.hostFill} stroke={svgColors.hostStroke} strokeWidth="1.8" />
              <polygon points="14,32 30,10 174,10 160,32" fill="url(#spPvPanel)" stroke="#86EFAC" strokeWidth="1" />
              <line x1="60" y1="10" x2="48" y2="32" stroke="#D1FAE5" strokeOpacity="0.45" strokeWidth="1" />
              <line x1="96" y1="10" x2="84" y2="32" stroke="#D1FAE5" strokeOpacity="0.45" strokeWidth="1" />
              <line x1="132" y1="10" x2="120" y2="32" stroke="#D1FAE5" strokeOpacity="0.45" strokeWidth="1" />
              <line x1="22" y1="21" x2="167" y2="21" stroke="#D1FAE5" strokeOpacity="0.45" strokeWidth="1" />
              <rect x="24" y="52" width="34" height="20" rx="2" fill={svgColors.hostWin} stroke={svgColors.hostWinStroke} />
              <rect x="77" y="52" width="34" height="20" rx="2" fill={svgColors.hostWin} stroke={svgColors.hostWinStroke} />
              <rect x="130" y="52" width="34" height="20" rx="2" fill={svgColors.hostWin} stroke={svgColors.hostWinStroke} />
              <text x="94" y="96" textAnchor="middle" fill={svgColors.brandText} fontSize="12" fontWeight="700" fontFamily="DM Sans, sans-serif">
                Villa B · Sunny Host
              </text>
              <text x="94" y="115" textAnchor="middle" fill={svgColors.hostSub} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                1,877 kWh/kWp · Unshaded
              </text>
              <text x="94" y="134" textAnchor="middle" fill={svgColors.brandText} fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                +10% Credit · 0 Upfront
              </text>
            </g>

            {/* Shared Liquid-Cooled BESS Cabinet (x=514..612, y=168..256) */}
            <g transform="translate(514, 168)">
              <rect x="0" y="0" width="98" height="88" rx="7" fill={svgColors.bessFill} stroke={svgColors.bessStroke} strokeWidth="1.8" />
              <rect x="12" y="12" width="74" height="10" rx="2" fill="url(#spBessGrad)" />
              <rect x="12" y="27" width="74" height="10" rx="2" fill="url(#spBessGrad)" opacity="0.82" />
              <rect x="12" y="42" width="74" height="10" rx="2" fill="url(#spBessGrad)" opacity="0.65" />
              <text x="49" y="67" textAnchor="middle" fill={svgColors.bessTitle} fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                LIQUID LFP
              </text>
              <text x="49" y="80" textAnchor="middle" fill={svgColors.bessSub} fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                29.6°C MAX
              </text>
            </g>

            {/* Building C: Shaded Off-Taker (x=648..808, y=144..256) */}
            <g transform="translate(648, 122)">
              <polygon points="116,-6 170,-6 170,28 144,28" fill="#DC2626" opacity={isDark ? '0.2' : '0.1'} />
              <rect x="0" y="22" width="160" height="112" rx="6" fill={svgColors.offTakerFill} stroke={svgColors.offTakerStroke} strokeWidth="1.5" />
              <rect x="12" y="10" width="136" height="12" rx="3" fill={svgColors.offTakerRoof} stroke="#DC2626" strokeWidth="1.1" />
              <rect x="28" y="1" width="22" height="9" rx="1.5" fill="#94A3B8" />
              <rect x="22" y="38" width="28" height="18" rx="2" fill={svgColors.offTakerWin} stroke={svgColors.offTakerWinStroke} />
              <rect x="66" y="38" width="28" height="18" rx="2" fill={svgColors.offTakerWin} stroke={svgColors.offTakerWinStroke} />
              <rect x="110" y="38" width="28" height="18" rx="2" fill={svgColors.offTakerWin} stroke={svgColors.offTakerWinStroke} />
              <text x="80" y="79" textAnchor="middle" fill={svgColors.offTakerTitle} fontSize="11.5" fontWeight="700" fontFamily="DM Sans, sans-serif">
                Villa C · Member
              </text>
              <text x="80" y="97" textAnchor="middle" fill={svgColors.offTakerSub} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                No Panels · 0 EGP Cost
              </text>
              <text x="80" y="115" textAnchor="middle" fill={svgColors.brandText} fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                -20% Electricity Bill
              </text>
            </g>

            {/* Generation Flow (Daytime Solar Charge from Villa B to Shared Battery) */}
            <path
              d="M 444 152 Q 508 112 563 166"
              fill="none"
              stroke={svgColors.chargeFlow}
              strokeWidth="2.8"
              className="rp-flow-line"
            />
            <text
              x="540"
              y="96"
              textAnchor="middle"
              fill={svgColors.chargeFlow}
              fontSize="10"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              DAYTIME SOLAR CHARGE
            </text>

            {/* Distribution Flow (Evening Battery Delivery to Neighbors) */}
            <path d="M 612 212 L 648 212" fill="none" stroke={svgColors.distFlow} strokeWidth="2.6" className="rp-flow-line-slow" />
            <path
              d="M 563 256 L 563 302 L 112 302 L 112 256"
              fill="none"
              stroke={svgColors.distFlow}
              strokeWidth="2.5"
              className="rp-flow-line-slow"
            />
            <path d="M 350 302 L 350 256" fill="none" stroke={svgColors.distFlow} strokeWidth="2.5" className="rp-flow-line-slow" />
            <text
              x="420"
              y="326"
              textAnchor="middle"
              fill={svgColors.offTakerTitle}
              fontSize="10"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              EVENING POWER DELIVERY (5 PM – 11 PM PEAK)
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
