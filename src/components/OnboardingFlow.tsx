import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BatteryCharging,
  Building2,
  Check,
  Columns2,
  Compass,
  Cpu,
  HelpCircle,
  Map as MapIcon,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import { SolpoolLogo } from './SolpoolLogo';
import { useAuth } from '../lib/authContext';
import { useTheme } from '../lib/themeContext';
import type { UserRole } from '../types/geospatial';
import type { WorkspaceSection } from './TopNavBar';

interface OnboardingFlowProps {
  initialStep?: number;
  initialRole: UserRole;
  onFinish: (role: UserRole, startSection: WorkspaceSection) => void;
}

const ROLE_OPTIONS: {
  id: UserRole;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'solar_company',
    title: 'Solar Planner (EPC)',
    subtitle: 'Screen rooftops, check cable voltage limits, and export equipment lists.',
    icon: ShieldCheck,
  },
  {
    id: 'compound_rep',
    title: 'Compound Manager (HOA)',
    subtitle: 'See which roofs produce power and estimate monthly resident bill savings.',
    icon: Building2,
  },
  {
    id: 'developer',
    title: 'Real Estate Developer',
    subtitle: 'Compare project return, payback time, and multi-building solar layouts.',
    icon: Compass,
  },
];

const TOTAL_STEPS = 4;

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  initialStep = 0,
  initialRole,
  onFinish,
}) => {
  const { profile, updateOnboardingProgress, completeOnboarding } = useAuth();
  const { isDark } = useTheme();
  const [step, setStep] = useState<number>(Math.min(TOTAL_STEPS - 1, Math.max(0, initialStep)));
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);
  const [saving, setSaving] = useState<boolean>(false);

  const firstName = (profile?.displayName || 'there').split(' ')[0];

  const handleNext = () => {
    const nextStep = Math.min(TOTAL_STEPS - 1, step + 1);
    setStep(nextStep);
    void updateOnboardingProgress(nextStep, selectedRole).catch(() => {});
  };

  const handleBack = () => {
    setStep((prev) => Math.max(0, prev - 1));
  };

  const handleComplete = async (startSection: WorkspaceSection) => {
    setSaving(true);
    try {
      await completeOnboarding(selectedRole);
    } catch {
      // Allow entering workspace even if offline
    } finally {
      setSaving(false);
      onFinish(selectedRole, startSection);
    }
  };

  const progressPct = ((step + 1) / TOTAL_STEPS) * 100;

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F7F9F8] text-[#111C18] dark:bg-[#0A110E] dark:text-[#EDF3F0]">
      {/* Minimal Top Bar */}
      <header className="flex items-center justify-between gap-4 border-b border-[#E2E8E5] bg-white px-6 py-4 dark:border-[#1F3029] dark:bg-[#101A16] lg:px-10">
        <SolpoolLogo variant={isDark ? 'light' : 'dark'} size="sm" />

        <div className="flex items-center gap-4 text-xs text-[#52645D] dark:text-[#9EB3A9]">
          <span className="font-mono tabular-nums">
            Step {step + 1} of {TOTAL_STEPS} · ~2 min quick tour
          </span>
          <button
            type="button"
            onClick={() => handleComplete('map')}
            disabled={saving}
            className="font-medium text-[#52645D] underline-offset-4 hover:text-[#111C18] hover:underline dark:text-[#9EB3A9] dark:hover:text-[#EDF3F0] whitespace-nowrap cursor-pointer"
          >
            Skip tour
          </button>
        </div>
      </header>

      {/* Hairline Progress Bar */}
      <div className="h-1 w-full bg-[#E2E8E5] dark:bg-[#182620]">
        <div
          className="h-full bg-[#14532D] transition-all duration-300 dark:bg-[#22C55E]"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Main Centered Onboarding Content */}
      <main className="mx-auto flex w-full max-w-[880px] flex-1 flex-col justify-center px-6 py-10 lg:px-10">
        {/* Step 1: Welcome & Role Selection */}
        {step === 0 && (
          <section>
            <div className="text-xs font-semibold text-[#14532D] dark:text-[#4ADE80]">
              Welcome, {firstName} · 30 seconds
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.025em] text-[#111C18] dark:text-[#EDF3F0] sm:text-3xl">
              How will you use SolPool?
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
              Pick the view that fits you best. You can switch anytime from the top bar.
            </p>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {ROLE_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = selectedRole === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setSelectedRole(option.id)}
                    className={`flex flex-col items-start rounded-xl border p-5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#14532D] bg-[#ECF3EE] dark:border-[#22C55E] dark:bg-[#132A1E]'
                        : 'border-[#DCE3DF] bg-white hover:border-[#14532D]/40 dark:border-[#1F3029] dark:bg-[#101A16] dark:hover:border-[#4ADE80]/40'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                          active
                            ? 'bg-[#14532D] text-white dark:bg-[#22C55E] dark:text-[#04140A]'
                            : 'bg-[#F1F5F3] text-[#14532D] dark:bg-[#182620] dark:text-[#4ADE80]'
                        }`}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      {active && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#14532D] text-white dark:bg-[#22C55E] dark:text-[#04140A]">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <h2 className="mt-4 font-display text-base font-bold text-[#111C18] dark:text-[#EDF3F0]">
                      {option.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
                      {option.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Step 2: How Shared Rooftop Solar Works */}
        {step === 1 && (
          <section>
            <div className="text-xs font-semibold text-[#14532D] dark:text-[#4ADE80]">
              Core Concept · 30 seconds
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.025em] text-[#111C18] dark:text-[#EDF3F0] sm:text-3xl">
              How a Solar Pool works
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
              Instead of putting small, expensive systems on every roof (including shaded ones),
              SolPool groups neighboring buildings into one shared system.
            </p>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-[#DCE3DF] bg-white p-5 dark:border-[#1F3029] dark:bg-[#101A16]">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FEF3C7] text-[#B45309] dark:bg-[#2E230E] dark:text-[#FBBF24]">
                  <Sun className="h-4.5 w-4.5" />
                </div>
                <h2 className="mt-4 font-display text-base font-bold text-[#111C18] dark:text-[#EDF3F0]">
                  1. Sunny Roofs Generate
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
                  Panels go only on the sunniest, unshaded rooftops—cutting wasted hardware cost and
                  earning host roofs an extra 10% bill credit.
                </p>
              </div>

              <div className="rounded-xl border border-[#DCE3DF] bg-white p-5 dark:border-[#1F3029] dark:bg-[#101A16]">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#ECF3EE] text-[#14532D] dark:bg-[#132A1E] dark:text-[#4ADE80]">
                  <BatteryCharging className="h-4.5 w-4.5" />
                </div>
                <h2 className="mt-4 font-display text-base font-bold text-[#111C18] dark:text-[#EDF3F0]">
                  2. One Shared Battery
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
                  Extra midday sunshine is stored in a single outdoor liquid-cooled battery built to
                  handle 45°C summer heat safely.
                </p>
              </div>

              <div className="rounded-xl border border-[#DCE3DF] bg-white p-5 dark:border-[#1F3029] dark:bg-[#101A16]">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#DBEAFE] text-[#1D4ED8] dark:bg-[#13233E] dark:text-[#60A5FA]">
                  <Users className="h-4.5 w-4.5" />
                </div>
                <h2 className="mt-4 font-display text-base font-bold text-[#111C18] dark:text-[#EDF3F0]">
                  3. Neighbors Share Savings
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
                  Underground cables deliver evening power to nearby homes at roughly 20% below grid
                  electricity rates, with zero upfront cost to residents.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Step 3: Quick Workspace Tour */}
        {step === 2 && (
          <section>
            <div className="text-xs font-semibold text-[#14532D] dark:text-[#4ADE80]">
              Workspace Controls · 40 seconds
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.025em] text-[#111C18] dark:text-[#EDF3F0] sm:text-3xl">
              Four tools you’ll use most
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
              Everything in SolPool updates live from real building footprints and local weather data.
            </p>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex gap-3.5 rounded-xl border border-[#DCE3DF] bg-white p-4 dark:border-[#1F3029] dark:bg-[#101A16]">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#ECF3EE] text-[#14532D] dark:bg-[#132A1E] dark:text-[#4ADE80]">
                  <MapIcon className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
                    Interactive 3D Map &amp; Custom Pools
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
                    Click any building to view its Solar Score, shade loss, and yearly output—or draw
                    your own circle or polygon to build a custom pool.
                  </p>
                </div>
              </div>

              <div className="flex gap-3.5 rounded-xl border border-[#DCE3DF] bg-white p-4 dark:border-[#1F3029] dark:bg-[#101A16]">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#ECF3EE] text-[#14532D] dark:bg-[#132A1E] dark:text-[#4ADE80]">
                  <Columns2 className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
                    Optimization Plans &amp; Split View
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
                    Switch between Lowest Cost, Best Balance, and Max Clean Energy—or open Split View
                    to compare two plans side by side.
                  </p>
                </div>
              </div>

              <div className="flex gap-3.5 rounded-xl border border-[#DCE3DF] bg-white p-4 dark:border-[#1F3029] dark:bg-[#101A16]">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#ECF3EE] text-[#14532D] dark:bg-[#132A1E] dark:text-[#4ADE80]">
                  <HelpCircle className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
                    Hover ? Icons for Plain Explanations
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
                    Unsure about a term like kWp, LCOE, or Voltage Drop? Hover any small ? icon for a
                    quick plain-English definition.
                  </p>
                </div>
              </div>

              <div className="flex gap-3.5 rounded-xl border border-[#DCE3DF] bg-white p-4 dark:border-[#1F3029] dark:bg-[#101A16]">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#ECF3EE] text-[#14532D] dark:bg-[#132A1E] dark:text-[#4ADE80]">
                  <Cpu className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
                    Hardware List &amp; One-Click Reports
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
                    Review priced solar panels, inverters, batteries, and cables—then print a PDF or
                    export CSV/JSON data from the Report tab.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Step 4: Ready to Launch */}
        {step === 3 && (
          <section>
            <div className="text-xs font-semibold text-[#14532D] dark:text-[#4ADE80]">
              All set · 15 seconds
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.025em] text-[#111C18] dark:text-[#EDF3F0] sm:text-3xl">
              Your workspace is ready, {firstName}.
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
              We’ve configured your view for{' '}
              <span className="font-semibold text-[#111C18] dark:text-[#EDF3F0]">
                {ROLE_OPTIONS.find((r) => r.id === selectedRole)?.title}
              </span>
              . Choose where you’d like to start:
            </p>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleComplete('map')}
                className="flex flex-col justify-between rounded-xl border border-[#14532D] bg-[#ECF3EE] p-5 text-left transition-colors hover:bg-[#DFECE4] dark:border-[#22C55E] dark:bg-[#132A1E] dark:hover:bg-[#173626] cursor-pointer"
              >
                <div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#14532D] text-white dark:bg-[#22C55E] dark:text-[#04140A]">
                    <MapIcon className="h-4.5 w-4.5" />
                  </div>
                  <h2 className="mt-4 font-display text-base font-bold text-[#111C18] dark:text-[#EDF3F0]">
                    Open 3D Solar Map
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#4A5D55] dark:text-[#B8C9C0]">
                    Explore the Al Dyar pilot compound in 3D, click buildings, and inspect battery
                    and bill savings.
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D] dark:text-[#4ADE80]">
                  <span>{saving ? 'Opening workspace...' : 'Start on 3D Map'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => handleComplete('split')}
                className="flex flex-col justify-between rounded-xl border border-[#DCE3DF] bg-white p-5 text-left transition-colors hover:border-[#14532D]/40 dark:border-[#1F3029] dark:bg-[#101A16] dark:hover:border-[#4ADE80]/40 cursor-pointer"
              >
                <div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F1F5F3] text-[#14532D] dark:bg-[#182620] dark:text-[#4ADE80]">
                    <Columns2 className="h-4.5 w-4.5" />
                  </div>
                  <h2 className="mt-4 font-display text-base font-bold text-[#111C18] dark:text-[#EDF3F0]">
                    Compare Plans Side-by-Side
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
                    Jump directly into Split View to compare Lowest Cost, Best Balance, and Max
                    Energy on synchronized 3D maps.
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D] dark:text-[#4ADE80]">
                  <span>Open Split View</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>
            </div>
          </section>
        )}

        {/* Step Footer Controls */}
        <div className="mt-10 flex items-center justify-between border-t border-[#E2E8E5] pt-6 dark:border-[#1F3029]">
          <button
            type="button"
            onClick={handleBack}
            disabled={step === 0 || saving}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E2DC] bg-white px-4 py-2 text-xs font-medium text-[#1E2925] transition-colors hover:bg-[#F7F9F8] disabled:invisible cursor-pointer dark:border-[#293E35] dark:bg-[#101A16] dark:text-[#EDF3F0] dark:hover:bg-[#182620]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          {step < TOTAL_STEPS - 1 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] cursor-pointer dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]"
            >
              <span>Continue</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleComplete('map')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] disabled:opacity-60 cursor-pointer dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]"
            >
              <span>{saving ? 'Saving...' : 'Enter SolPool'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </main>
    </div>
  );
};
