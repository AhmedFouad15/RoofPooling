import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Moon, Sun } from 'lucide-react';
import { SolpoolLogo } from './SolpoolLogo';
import { useAuth, type AuthIntent } from '../lib/authContext';
import { useTheme } from '../lib/themeContext';

interface AuthScreenProps {
  onBack: () => void;
  onAuthenticated: (needsOnboarding: boolean) => void;
}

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
    <div className="flex h-full min-h-screen w-full flex-col justify-between bg-[#F7F9F8] px-6 py-8 text-[#111C18] dark:bg-[#0A110E] dark:text-[#EDF3F0] sm:px-10 lg:px-14 lg:py-10">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52645D] transition-colors hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:text-[#EDF3F0] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to home</span>
        </button>

        <div className="flex items-center gap-3 lg:hidden">
          <SolpoolLogo variant={isDark ? 'light' : 'dark'} size="sm" />
          <button
            type="button"
            onClick={(e) => toggleTheme(e)}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D8E2DC] bg-white text-[#52645D] hover:text-[#111C18] dark:border-[#293E35] dark:bg-[#101A16] dark:text-[#9EB3A9] dark:hover:text-[#4ADE80] cursor-pointer"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div className="mx-auto my-10 w-full max-w-[400px]">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#111C18] dark:text-[#EDF3F0] sm:text-[28px]">
            {mode === 'signup' ? 'Create your SolPool account' : 'Welcome back to SolPool'}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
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

        <div className="mt-7 space-y-3">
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
    </div>
  );
};
