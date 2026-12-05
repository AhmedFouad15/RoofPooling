import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Moon, Sun } from 'lucide-react';
import { SolpoolLogo } from './SolpoolLogo';
import { useAuth, type AuthIntent } from '../lib/authContext';
import { useTheme } from '../lib/themeContext';

interface AuthScreenProps {
  onBack: () => void;
  onAuthenticated: (needsOnboarding: boolean) => void;
}

const HERO_IMAGE_SRC = '/src/assets/images/solpool_aerial_city_hero_1796455439607.jpg';

const GoogleMark: React.FC = () => (
  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.4v3.1A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.39 14.32a7.21 7.21 0 0 1 0-4.64v-3.1H1.4a12 12 0 0 0 0 10.84l3.99-3.1z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.58l3.99 3.1A7.15 7.15 0 0 1 12 4.75z"
    />
  </svg>
);

export const AuthScreen: React.FC<AuthScreenProps> = ({ onBack, onAuthenticated }) => {
  const [mode, setMode] = useState<AuthIntent>('signup');
  const [imgFailed, setImgFailed] = useState(false);
  const { signInWithGoogle, isSigningIn, authError, clearAuthError } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const handleModeSwitch = (next: AuthIntent) => {
    setMode(next);
    clearAuthError();
  };

  const handleContinueWithGoogle = async () => {
    const profile = await signInWithGoogle(mode);
    if (profile) {
      const needsOnboarding = !profile.onboardingCompleted;
      onAuthenticated(needsOnboarding);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F7F9F8] text-[#111C18] dark:bg-[#0A110E] dark:text-[#EDF3F0] lg:flex-row">
      {/* Left Column: Atmospheric Context Panel */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-[#091811] px-6 py-7 text-white lg:w-[46%] lg:px-12 lg:py-10">
        <div className="pointer-events-none absolute inset-0">
          {!imgFailed ? (
            <img
              src={HERO_IMAGE_SRC}
              alt="Aerial view of modern solar rooftops and landscaped courtyards"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover object-center brightness-[0.45] contrast-[1.1] saturate-[0.85]"
            />
          ) : (
            <div className="h-full w-full bg-[radial-gradient(ellipse_at_top_left,#0F291D_0%,#06130D_60%,#030806_100%)]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#040C08]/85 via-[#07160F]/72 to-[#030906]/95" />
        </div>

        <div className="relative z-10 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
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
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer lg:hidden"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="relative z-10 my-10 max-w-md lg:my-0">
          <h1
            className="font-display text-3xl font-bold leading-tight tracking-[-0.025em] text-white sm:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            Plan shared rooftop solar in minutes.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#C5D6CE] sm:text-[15px]">
            Inspect real 3D rooftops, size one shared liquid-cooled battery for the neighborhood,
            and compare bill savings side by side.
          </p>

          <div className="mt-8 space-y-3 border-t border-white/15 pt-6 text-sm leading-relaxed text-[#C5D6CE]">
            <p>Real 3D building heights, shading scores, and sun data for New Cairo.</p>
            <p>Side-by-side comparison across cost, balance, and max clean energy plans.</p>
          </div>
        </div>

        <div className="relative z-10 hidden items-center justify-between text-xs text-[#8DA398] lg:flex">
          <span>SolPool · Shared Rooftop Solar Platform</span>
          <span>Zero upfront cost planning</span>
        </div>
      </aside>

      {/* Right Column: Focused Sign Up / Log In Form */}
      <main className="relative flex flex-1 flex-col justify-between px-6 py-8 sm:px-10 lg:px-16 lg:py-10">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52645D] transition-colors hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:text-[#EDF3F0] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to home</span>
          </button>

          <button
            type="button"
            onClick={(e) => toggleTheme(e)}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="hidden h-9 w-9 items-center justify-center rounded-lg border border-[#D8E2DC] bg-white text-[#52645D] hover:text-[#111C18] dark:border-[#293E35] dark:bg-[#101A16] dark:text-[#9EB3A9] dark:hover:text-[#4ADE80] lg:flex cursor-pointer"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="mx-auto my-10 w-full max-w-[420px]">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#111C18] dark:text-[#EDF3F0]">
              {mode === 'signup' ? 'Create your SolPool account' : 'Welcome back to SolPool'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
              {mode === 'signup'
                ? 'Sign up with Google to get started and save your workspace role.'
                : 'Log in with your Google account to return to your 3D solar workspace.'}
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-300/70 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-800 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200"
            >
              {authError}
            </div>
          )}

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={handleContinueWithGoogle}
              disabled={isSigningIn}
              className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-[#14532D] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#166534] disabled:opacity-60 cursor-pointer dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]"
            >
              {isSigningIn ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : (
                <GoogleMark />
              )}
              <span>
                {isSigningIn
                  ? 'Connecting with Google...'
                  : mode === 'signup'
                  ? 'Sign Up with Google'
                  : 'Log In with Google'}
              </span>
              {!isSigningIn && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>

          <div className="mt-6 border-t border-[#E2E8E5] pt-5 text-center text-xs text-[#64746E] dark:border-[#1F3029] dark:text-[#7F968B]">
            {mode === 'signup' ? (
              <p>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => handleModeSwitch('login')}
                  className="font-semibold text-[#14532D] hover:underline dark:text-[#4ADE80] cursor-pointer"
                >
                  Log in
                </button>
              </p>
            ) : (
              <p>
                New to SolPool?{' '}
                <button
                  type="button"
                  onClick={() => handleModeSwitch('signup')}
                  className="font-semibold text-[#14532D] hover:underline dark:text-[#4ADE80] cursor-pointer"
                >
                  Create an account
                </button>
              </p>
            )}
          </div>
        </div>

        <div aria-hidden="true" />
      </main>
    </div>
  );
};
