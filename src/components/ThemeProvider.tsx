import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import venomTendrilsUrl from '../assets/masks/venom-tendrils.webp';
import venomDropletsUrl from '../assets/masks/venom-droplets.webp';
import { THEME_STORAGE_KEY, ThemeContext, type Theme } from '../lib/themeContext';

function preloadMask(url: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    if (typeof img.decode === 'function') {
      img
        .decode()
        .then(() => resolve())
        .catch(() => resolve());
    } else {
      img.onload = () => resolve();
      img.onerror = () => resolve();
    }
  });
}

function getInitialTheme(): Theme {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light') return 'light';
      if (saved === 'dark') return 'dark';
    } catch {
      // Ignore storage access restrictions
    }
  }
  if (typeof document !== 'undefined' && !document.documentElement.classList.contains('dark')) {
    return 'light';
  }
  return 'dark';
}

function applyThemeToDom(nextTheme: Theme, persist = false): void {
  const root = document.documentElement;
  root.classList.toggle('dark', nextTheme === 'dark');
  root.style.colorScheme = nextTheme;
  if (persist) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage access restrictions
    }
  }
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void | Promise<void>) => ViewTransitionLike;
};

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const isTransitioningRef = useRef<boolean>(false);
  const masksReadyRef = useRef<Promise<void>>(Promise.resolve());

  // Sync DOM class on initial mount & preload + decode both 1024x1024 RGBA alpha masks
  useEffect(() => {
    applyThemeToDom(theme);
    masksReadyRef.current = Promise.all([
      preloadMask(venomTendrilsUrl),
      preloadMask(venomDropletsUrl),
    ]).then(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleTheme = useCallback(
    async (e?: React.MouseEvent<HTMLElement>) => {
      if (isTransitioningRef.current) return;

      const nextTheme: Theme = theme === 'dark' ? 'light' : 'dark';
      const doc = document as DocumentWithViewTransition;
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      // Capture click origin BEFORE any await (React synthetic event target is safest synchronously)
      let ox = window.innerWidth / 2;
      let oy = window.innerHeight / 2;
      if (e?.currentTarget) {
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) {
          ox = rect.left + rect.width / 2;
          oy = rect.top + rect.height / 2;
        }
      } else if (e && (e.clientX || e.clientY)) {
        ox = e.clientX;
        oy = e.clientY;
      }

      if (!doc.startViewTransition || prefersReducedMotion) {
        applyThemeToDom(nextTheme, true);
        setTheme(nextTheme);
        return;
      }

      isTransitioningRef.current = true;

      try {
        await masksReadyRef.current;

        const root = document.documentElement;
        const maxCorner = Math.hypot(
          Math.max(ox, window.innerWidth - ox),
          Math.max(oy, window.innerHeight - oy)
        );

        // Staggered multi-layer end sizes & midpoints (offset: 0 -> 0.55 -> 1)
        const s1End = Math.ceil(maxCorner * 4.6); // Tendrils
        const s2End = Math.ceil(maxCorner * 5.2); // Droplets (sprint ahead)
        const s3End = Math.ceil(maxCorner * 4.4); // Solid radial core

        const s1Mid = Math.ceil(s1End * 0.46);
        const s2Mid = Math.ceil(s2End * 0.55);
        const s3Mid = Math.ceil(s3End * 0.12);

        const pos = (s1: number, s2: number, s3: number) =>
          `${(ox - s1 / 2).toFixed(1)}px ${(oy - s1 / 2).toFixed(1)}px, ${(ox - s2 / 2).toFixed(1)}px ${(oy - s2 / 2).toFixed(1)}px, ${(ox - s3 / 2).toFixed(1)}px ${(oy - s3 / 2).toFixed(1)}px`;

        const size = (s1: number, s2: number, s3: number) =>
          `${s1}px ${s1}px, ${s2}px ${s2}px, ${s3}px ${s3}px`;

        const p0 = pos(0, 0, 0);
        const sz0 = size(0, 0, 0);
        const pMid = pos(s1Mid, s2Mid, s3Mid);
        const szMid = size(s1Mid, s2Mid, s3Mid);
        const pEnd = pos(s1End, s2End, s3End);
        const szEnd = size(s1End, s2End, s3End);

        root.style.setProperty('--venom-mask-1', `url("${venomTendrilsUrl}")`);
        root.style.setProperty('--venom-mask-2', `url("${venomDropletsUrl}")`);
        root.classList.add('venom-transition');

        const transition = doc.startViewTransition(() => {
          flushSync(() => {
            applyThemeToDom(nextTheme, true);
            setTheme(nextTheme);
          });
        });

        await transition.ready;

        root.animate(
          [
            { maskSize: sz0, maskPosition: p0, offset: 0 },
            { maskSize: szMid, maskPosition: pMid, offset: 0.55 },
            { maskSize: szEnd, maskPosition: pEnd, offset: 1 },
          ],
          {
            duration: 2400,
            easing: 'cubic-bezier(0.28, 0.68, 0.32, 1)',
            pseudoElement: '::view-transition-new(root)',
            fill: 'forwards',
          }
        );

        await transition.finished;
      } catch {
        // Fallback if View Transition is aborted or rejected
        applyThemeToDom(nextTheme, true);
        setTheme(nextTheme);
      } finally {
        document.documentElement.classList.remove('venom-transition');
        isTransitioningRef.current = false;
      }
    },
    [theme]
  );

  const value = useMemo(
    () => ({ theme, isDark: theme === 'dark', toggleTheme }),
    [theme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};
