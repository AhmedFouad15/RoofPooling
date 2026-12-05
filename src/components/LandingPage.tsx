import React, { useState } from 'react';
import { ArrowRight, Moon, Play, Sun } from 'lucide-react';
import heroAerialImg from '../assets/images/solpool_aerial_city_hero_1796455439607.jpg';
import { SolpoolLogo } from './SolpoolLogo';
import { AuthScreen } from './AuthScreen';
import { useTheme } from '../lib/themeContext';

interface LandingPageProps {
  onExplore: () => void;
  onViewDemo: () => void;
  onOpenHowItWorks: () => void;
  authOpen?: boolean;
  onCloseAuth?: () => void;
  onAuthenticated?: (needsOnboarding: boolean) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onExplore,
  onViewDemo,
  onOpenHowItWorks,
  authOpen = false,
  onCloseAuth,
  onAuthenticated,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-[#0E2418] text-white dark:bg-[#050A08]">
      {/* Single Continuous Full-Bleed Aerial Urban Rooftop Background */}
      <div className="pointer-events-none fixed inset-0 z-0">
        {!imgFailed ? (
          <img
            src={heroAerialImg}
            alt="Bird's-eye aerial view of modern sunlit urban rooftops with solar panel arrays and green landscaped courtyards"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`h-full w-full object-cover object-center transition-all duration-500 ${
              isDark ? 'brightness-[0.58] contrast-[1.12] saturate-[0.85]' : 'brightness-100'
            }`}
          />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(ellipse_at_top_left,#1B4332_0%,#0E291C_48%,#07150E_100%)] dark:bg-[radial-gradient(ellipse_at_top_left,#0E241A_0%,#07130E_50%,#030806_100%)]" />
        )}
        {/* Measured scrim: airy forest-emerald in light mode, deep obsidian-forest in dark mode */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0A2216]/72 via-[#0F2C1E]/54 to-[#081A11]/82 dark:from-[#040B08]/88 dark:via-[#06120D]/76 dark:to-[#030806]/94" />
      </div>

      {/* Right Sliding Dark Auth Panel (slides smoothly in from the right over the same background) */}
      <aside
        aria-hidden={!authOpen}
        className={`fixed inset-y-0 right-0 z-30 w-full overflow-y-auto border-l border-[#DCE3DF] shadow-2xl shadow-black/50 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform dark:border-[#1F3029] lg:w-[48%] ${
          authOpen
            ? 'translate-x-0 pointer-events-auto'
            : 'translate-x-full pointer-events-none'
        }`}
      >
        <AuthScreen
          onBack={() => onCloseAuth?.()}
          onAuthenticated={(needsOnboarding) => onAuthenticated?.(needsOnboarding)}
        />
      </aside>

      {/* Landing Hero Content (fades out cleanly as the right auth panel slides in) */}
      <div
        aria-hidden={authOpen}
        className={`relative z-10 flex min-h-screen w-full flex-col transition-all duration-300 ease-out motion-reduce:transition-none ${
          authOpen
            ? 'pointer-events-none opacity-0 -translate-y-2'
            : 'pointer-events-auto opacity-100 translate-y-0 delay-100'
        }`}
      >
        {/* Minimal Top Navigation Bar */}
        <header className="mx-auto flex w-full max-w-[1360px] items-center justify-between gap-8 px-6 py-5 lg:px-10">
          <a
            href="#home"
            onClick={(e) => e.preventDefault()}
            className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-300"
          >
            <SolpoolLogo variant="light" size="md" />
          </a>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={(e) => toggleTheme(e)}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20 cursor-pointer dark:border-[#2B4338] dark:bg-[#101C17]/80 dark:text-[#86EFAC] dark:hover:bg-[#172821]"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onExplore}
              className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#111C18] shadow-sm hover:bg-[#EDF4F0] whitespace-nowrap shrink-0 cursor-pointer dark:border dark:border-[#293E35] dark:bg-[#101A16] dark:text-[#EDF3F0] dark:hover:bg-[#182720]"
            >
              Explore Solpool
            </button>
          </div>
        </header>

        {/* Main Focal Hero Content */}
        <main className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col justify-center px-6 pb-16 pt-8 lg:px-10">
          <div className="max-w-2xl">
            <h1
              className="font-display font-bold tracking-[-0.03em] text-white leading-[1.08]"
              style={{
                fontSize: 'clamp(2.5rem, 5.2vw, 4.25rem)',
                textWrap: 'balance',
              }}
            >
              Turn rooftops into shared energy.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/85 dark:text-[#C5D6CE] sm:text-[17px]">
              Solpool finds the sunniest roofs in a neighborhood, connects nearby buildings to one
              shared battery, and lowers monthly electricity bills with zero upfront cost.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onExplore}
                className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-black/20 hover:bg-[#166534] whitespace-nowrap shrink-0 cursor-pointer dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]"
              >
                <span>Explore Solpool</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onViewDemo}
                className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/18 whitespace-nowrap shrink-0 cursor-pointer dark:border-[#2B4338] dark:bg-[#101C17]/80 dark:text-[#EDF3F0] dark:hover:bg-[#182A22]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>View Demo</span>
              </button>

              <button
                type="button"
                onClick={onOpenHowItWorks}
                className="px-3 py-2 text-sm font-medium text-white/80 underline-offset-4 hover:text-white hover:underline whitespace-nowrap shrink-0 cursor-pointer dark:text-[#A3B8AE] dark:hover:text-[#EDF3F0]"
              >
                How it works
              </button>
            </div>
          </div>
        </main>

        {/* Quiet Editorial Footer */}
        <footer className="mx-auto flex w-full max-w-[1360px] flex-wrap items-center justify-between gap-4 border-t border-white/12 px-6 py-4 text-xs text-white/65 dark:border-white/10 dark:text-[#869B91] lg:px-10">
          <span>Solpool · Shared Rooftop Solar &amp; Battery Planning</span>
          <span>New Cairo Pilot · Real 3D Buildings &amp; Solar Data</span>
        </footer>
      </div>

      {/* Left-Half Auth Context Layer (fades cleanly in over the SAME continuous aerial background) */}
      <div
        aria-hidden={!authOpen}
        className={`fixed inset-y-0 left-0 z-20 hidden w-[52%] flex-col justify-between px-12 py-10 text-white transition-all duration-400 ease-out motion-reduce:transition-none lg:flex ${
          authOpen
            ? 'pointer-events-auto opacity-100 translate-y-0 delay-150'
            : 'pointer-events-none opacity-0 translate-y-3'
        }`}
      >
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onCloseAuth?.()}
            className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-300 cursor-pointer"
            aria-label="Return to SolPool home"
          >
            <SolpoolLogo variant="light" size="md" />
          </button>

          <button
            type="button"
            onClick={(e) => toggleTheme(e)}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20 cursor-pointer dark:border-[#2B4338] dark:bg-[#101C17]/80 dark:text-[#86EFAC] dark:hover:bg-[#172821]"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="max-w-lg">
          <h1
            className="font-display text-3xl font-bold leading-tight tracking-[-0.025em] text-white xl:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            Plan shared rooftop solar in minutes.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/85 dark:text-[#C5D6CE] sm:text-[15px]">
            Inspect real 3D rooftops, size one shared liquid-cooled battery for the neighborhood,
            and compare bill savings side by side.
          </p>

          <div className="mt-8 space-y-3 border-t border-white/15 pt-6 text-sm leading-relaxed text-white/85 dark:text-[#C5D6CE]">
            <p>Real 3D building heights, shading scores, and sun data for New Cairo.</p>
            <p>Side-by-side comparison across cost, balance, and max clean energy plans.</p>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-white/65 dark:text-[#8DA398]">
          <span>SolPool · Shared Rooftop Solar Platform</span>
          <span>Zero upfront cost planning</span>
        </div>
      </div>
    </div>
  );
};
