import React from 'react';

interface SolpoolLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

const FULL_LOGO_SRC = '/assets/solpool-logo-transparent.png';
const ICON_LOGO_SRC = '/assets/solpool-icon-transparent.png';

/**
 * Official SolPool brand mark using true-transparent cropped PNG assets:
 * - On dark surfaces (variant="light"), displays the transparent full horizontal SolPool logo with zero background box.
 * - On light surfaces (variant="dark") and printed reports, displays the transparent icon inside a subtle emerald badge paired with the dark SolPool wordmark.
 */
export const SolpoolLogo: React.FC<SolpoolLogoProps> = ({
  variant = 'light',
  size = 'md',
  showWordmark = true,
}) => {
  const fullHeightClass =
    size === 'sm' ? 'h-8 w-auto' : size === 'lg' ? 'h-12 w-auto' : 'h-10 w-auto';

  const iconBoxClass =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg p-1'
      : size === 'lg'
      ? 'h-11 w-11 rounded-xl p-1.5'
      : 'h-9 w-9 rounded-lg p-1';

  const wordmarkClass =
    size === 'sm'
      ? 'text-[17px] tracking-[-0.025em]'
      : size === 'lg'
      ? 'text-[23px] tracking-[-0.03em]'
      : 'text-[19px] tracking-[-0.025em]';

  const isLight = variant === 'light';

  if (!showWordmark) {
    return (
      <img
        src={ICON_LOGO_SRC}
        alt="SolPool"
        referrerPolicy="no-referrer"
        className={`${fullHeightClass} object-contain select-none shrink-0`}
        draggable={false}
      />
    );
  }

  const lightSurfaceLockup = (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <span
        className={`inline-flex items-center justify-center bg-[#091A12] ring-1 ring-[#14532D]/20 shrink-0 ${iconBoxClass}`}
      >
        <img
          src={ICON_LOGO_SRC}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain"
          draggable={false}
        />
      </span>
      <span className={`font-display font-bold leading-none text-[#111C18] ${wordmarkClass}`}>
        SolPool
      </span>
    </span>
  );

  if (!isLight) {
    return lightSurfaceLockup;
  }

  return (
    <>
      <img
        src={FULL_LOGO_SRC}
        alt="SolPool"
        referrerPolicy="no-referrer"
        className={`${fullHeightClass} object-contain select-none shrink-0 print:hidden`}
        draggable={false}
      />
      <span className="hidden print:inline-flex">{lightSurfaceLockup}</span>
    </>
  );
};
