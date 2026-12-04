import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface HowItWorksModalProps {
  open: boolean;
  onClose: () => void;
}

export const HowItWorksModal: React.FC<HowItWorksModalProps> = ({ open, onClose }) => {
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
      aria-labelledby="how-it-works-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[820px] rounded-2xl border border-slate-700/80 bg-[#0F1724]/98 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-emerald-400">
              Track 2A Pooled Solar PV + Track 2B Shared Liquid-Cooled LFP
            </div>
            <h2 id="how-it-works-title" className="mt-1 text-xl font-extrabold text-white">
              Carpooling for Rooftops — How Roof Pooling Works
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              2 shaded or cluttered roofs stay completely empty while 1 sunny neighbor roof powers a
              single shared liquid-cooled LFP cabinet and cuts everyone&apos;s bill by 20% with 0 EGP upfront.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-slate-700/80 bg-slate-800/70 p-1.5 text-slate-400 transition-colors hover:border-slate-500 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Crisp Animated SVG Architecture Diagram */}
        <div className="mt-5 rounded-xl border border-slate-800 bg-[#090F1A] p-4">
          <svg
            viewBox="0 0 760 285"
            className="w-full h-auto"
            role="img"
            aria-label="Animated diagram showing 1 sunny solar host roof charging a shared liquid-cooled LFP battery cabinet that distributes clean evening electricity to 2 shaded neighbor homes"
          >
            <defs>
              <linearGradient id="sunGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.2" />
              </linearGradient>
              <linearGradient id="pvPanel" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
              <linearGradient id="bessGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
            </defs>

            {/* Subtle ground line & street corridor */}
            <line x1="24" y1="242" x2="736" y2="242" stroke="#1E293B" strokeWidth="2" />
            <rect x="24" y="242" width="712" height="28" rx="4" fill="#0F172A" />
            <text x="380" y="260" textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="JetBrains Mono, monospace">
              SHARED STREET LV TRENCH (XLPE Al 4x35 mm² · IEC 60364-5-52 ΔV &lt;= 3.0% PASS)
            </text>

            {/* Sun orb over sunny middle villa */}
            <circle cx="380" cy="36" r="26" fill="url(#sunGlow)" opacity="0.25" />
            <circle cx="380" cy="36" r="14" fill="#F59E0B" />
            <line x1="380" y1="54" x2="380" y2="80" stroke="#FBBF24" strokeWidth="1.5" strokeDasharray="3 3" />
            <line x1="364" y1="50" x2="346" y2="78" stroke="#FBBF24" strokeWidth="1.5" strokeDasharray="3 3" />
            <line x1="396" y1="50" x2="414" y2="78" stroke="#FBBF24" strokeWidth="1.5" strokeDasharray="3 3" />

            {/* VILLA 1: Shaded / Cluttered Off-Taker (Left) */}
            <g transform="translate(55, 118)">
              {/* Shade overlay triangle */}
              <polygon points="-16,-8 44,-8 12,30 -16,30" fill="#EF4444" opacity="0.14" />
              <rect x="0" y="22" width="132" height="102" rx="6" fill="#162235" stroke="#3B82F6" strokeWidth="1.5" />
              {/* Empty roof with water tank / HVAC clutter */}
              <rect x="10" y="10" width="112" height="12" rx="3" fill="#1E293B" stroke="#EF4444" strokeWidth="1.2" />
              <rect x="20" y="2" width="18" height="8" rx="1.5" fill="#475569" />
              <rect x="92" y="0" width="14" height="10" rx="2" fill="#475569" />
              {/* Windows */}
              <rect x="18" y="42" width="26" height="22" rx="2" fill="#0B111B" stroke="#334155" />
              <rect x="54" y="42" width="26" height="22" rx="2" fill="#0B111B" stroke="#334155" />
              <rect x="90" y="42" width="24" height="22" rx="2" fill="#0B111B" stroke="#334155" />
              <text x="66" y="88" textAnchor="middle" fill="#60A5FA" fontSize="11" fontWeight="700" fontFamily="Inter, sans-serif">
                Villa A · Off-Taker
              </text>
              <text x="66" y="103" textAnchor="middle" fill="#94A3B8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                Roof Empty · 0 EGP HW
              </text>
              <text x="66" y="117" textAnchor="middle" fill="#34D399" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                -20% Electricity Bill
              </text>
            </g>

            {/* VILLA 2: Sunny Pooled Solar Host (Center) */}
            <g transform="translate(306, 92)">
              <rect x="0" y="34" width="148" height="116" rx="6" fill="#132A27" stroke="#10B981" strokeWidth="1.8" />
              {/* Tilted 26-deg Solar Array on Roof */}
              <polygon points="10,32 24,12 136,12 126,32" fill="url(#pvPanel)" stroke="#6EE7B7" strokeWidth="1.2" />
              <line x1="48" y1="12" x2="38" y2="32" stroke="#064E3B" strokeWidth="1" />
              <line x1="78" y1="12" x2="68" y2="32" stroke="#064E3B" strokeWidth="1" />
              <line x1="108" y1="12" x2="98" y2="32" stroke="#064E3B" strokeWidth="1" />
              <line x1="17" y1="22" x2="131" y2="22" stroke="#064E3B" strokeWidth="1" />
              {/* Windows */}
              <rect x="18" y="54" width="30" height="24" rx="2" fill="#0B111B" stroke="#10B981" strokeOpacity="0.45" />
              <rect x="59" y="54" width="30" height="24" rx="2" fill="#0B111B" stroke="#10B981" strokeOpacity="0.45" />
              <rect x="100" y="54" width="30" height="24" rx="2" fill="#0B111B" stroke="#10B981" strokeOpacity="0.45" />
              <text x="74" y="103" textAnchor="middle" fill="#34D399" fontSize="11.5" fontWeight="700" fontFamily="Inter, sans-serif">
                Villa B · Sunny Host
              </text>
              <text x="74" y="119" textAnchor="middle" fill="#CBD5E1" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                Unshaded PV (1,877 kWh/kWp)
              </text>
              <text x="74" y="135" textAnchor="middle" fill="#6EE7B7" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                +10% PPA Credit · 0 CAPEX
              </text>
            </g>

            {/* SHARED LIQUID-COOLED LFP BESS CABINET (Roadside Utility Pad) */}
            <g transform="translate(505, 166)">
              <rect x="0" y="0" width="76" height="76" rx="7" fill="#1F1A10" stroke="#F59E0B" strokeWidth="2" />
              <rect x="10" y="10" width="56" height="10" rx="2" fill="url(#bessGrad)" />
              <rect x="10" y="25" width="56" height="10" rx="2" fill="url(#bessGrad)" opacity="0.85" />
              <rect x="10" y="40" width="56" height="10" rx="2" fill="url(#bessGrad)" opacity="0.7" />
              <text x="38" y="62" textAnchor="middle" fill="#FCD34D" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                LIQUID LFP
              </text>
              <text x="38" y="72" textAnchor="middle" fill="#94A3B8" fontSize="7.5" fontFamily="JetBrains Mono, monospace">
                29.6°C MAX
              </text>
            </g>

            {/* VILLA 3: Shaded / Cluttered Off-Taker (Right) */}
            <g transform="translate(604, 118)">
              <polygon points="88,-8 148,-8 148,30 120,30" fill="#EF4444" opacity="0.14" />
              <rect x="0" y="22" width="128" height="102" rx="6" fill="#162235" stroke="#3B82F6" strokeWidth="1.5" />
              <rect x="10" y="10" width="108" height="12" rx="3" fill="#1E293B" stroke="#EF4444" strokeWidth="1.2" />
              <rect x="26" y="1" width="22" height="9" rx="1.5" fill="#475569" />
              <rect x="16" y="42" width="25" height="22" rx="2" fill="#0B111B" stroke="#334155" />
              <rect x="52" y="42" width="25" height="22" rx="2" fill="#0B111B" stroke="#334155" />
              <rect x="88" y="42" width="24" height="22" rx="2" fill="#0B111B" stroke="#334155" />
              <text x="64" y="88" textAnchor="middle" fill="#60A5FA" fontSize="11" fontWeight="700" fontFamily="Inter, sans-serif">
                Villa C · Off-Taker
              </text>
              <text x="64" y="103" textAnchor="middle" fill="#94A3B8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                Roof Empty · 0 EGP HW
              </text>
              <text x="64" y="117" textAnchor="middle" fill="#34D399" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                -20% Electricity Bill
              </text>
            </g>

            {/* Animated Generation Arc: Sunny Host -> Shared BESS */}
            <path
              d="M 454 148 Q 498 118 538 164"
              fill="none"
              stroke="#10B981"
              strokeWidth="3"
              className="rp-flow-line"
            />
            <text x="506" y="128" textAnchor="middle" fill="#34D399" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              DAYTIME SOLAR CHARGE
            </text>

            {/* Animated Distribution Flow: Shared BESS -> Villa C */}
            <path
              d="M 582 204 L 604 204"
              fill="none"
              stroke="#06B6D4"
              strokeWidth="2.8"
              className="rp-flow-line-slow"
            />

            {/* Animated Distribution Flow: Shared BESS -> Street Trench -> Villa A & B */}
            <path
              d="M 543 242 L 543 250 L 121 250 L 121 242"
              fill="none"
              stroke="#06B6D4"
              strokeWidth="2.5"
              className="rp-flow-line-slow"
            />
            <path
              d="M 380 250 L 380 242"
              fill="none"
              stroke="#06B6D4"
              strokeWidth="2.5"
              className="rp-flow-line-slow"
            />
            <text x="242" y="236" textAnchor="middle" fill="#38BDF8" fontSize="9" fontWeight="600" fontFamily="JetBrains Mono, monospace">
              EVENING PEAK DISPATCH (17:00–23:00 EET · WATER-FILLING CAP)
            </text>
          </svg>
        </div>

        {/* 3-Column Executive Takeaway */}
        <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
              01 · Select Only Prime Roofs
            </div>
            <div className="mt-1 font-semibold text-white">108-Ray 3D GBA Shading Filter</div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              Instead of installing low-yield panels on shaded or cluttered roofs, only the top unshaded neighbor rooftops host PV.
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-400">
              02 · One Shared Liquid LFP Hub
            </div>
            <div className="mt-1 font-semibold text-white">Roadside Utility Pad · 18-Yr Life</div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              A single liquid-cooled cabinet replaces dozens of heat-stressed home batteries, shaving 25%–36% off Cairo&apos;s evening peak.
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
              03 · Zero-CAPEX EaaS Savings
            </div>
            <div className="mt-1 font-semibold text-white">-20% Bill · 0 EGP Upfront</div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              An EaaS SPV finances CAPEX under EgyptERA Law 87/2015 (&lt; 500 kW exempt), earning 16.9%–18.3% IRR while residents save 20%.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
