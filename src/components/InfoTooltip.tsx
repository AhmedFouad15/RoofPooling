import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';
import { GLOSSARY, type GlossaryKey } from '../data/glossary';

interface InfoTooltipProps {
  /** Key from the shared plain-English glossary */
  term?: GlossaryKey;
  /** Optional custom heading (overrides glossary title) */
  title?: string;
  /** Optional custom explanation (overrides glossary description) */
  content?: string;
  /** Extra classes on the trigger button */
  className?: string;
  /** Icon size in pixels (default 13) */
  size?: number;
}

interface PopoverCoords {
  top: number;
  left: number;
  placement: 'top' | 'bottom';
}

const TOOLTIP_WIDTH = 264;
const VIEWPORT_PADDING = 12;
const VERTICAL_GAP = 8;

export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  term,
  title,
  content,
  className = '',
  size = 13,
}) => {
  const entry = term ? GLOSSARY[term] : undefined;
  const heading = title ?? entry?.title;
  const body = content ?? entry?.description ?? '';

  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const tooltipId = useId();

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceAbove = rect.top;
    const placement: 'top' | 'bottom' = spaceAbove > 140 ? 'top' : 'bottom';

    const centerX = rect.left + rect.width / 2;
    const halfWidth = TOOLTIP_WIDTH / 2;
    const clampedLeft = Math.max(
      VIEWPORT_PADDING + halfWidth,
      Math.min(window.innerWidth - VIEWPORT_PADDING - halfWidth, centerX)
    );

    setCoords({
      top: placement === 'top' ? rect.top - VERTICAL_GAP : rect.bottom + VERTICAL_GAP,
      left: clampedLeft,
      placement,
    });
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const show = useCallback(() => {
    clearCloseTimer();
    updatePosition();
    setOpen(true);
  }, [clearCloseTimer, updatePosition]);

  const scheduleHide = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 90);
  }, [clearCloseTimer]);

  useEffect(() => {
    if (!open) return;

    const handleScrollOrResize = () => updatePosition();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleOutsideClick = (e: MouseEvent) => {
      if (triggerRef.current && !triggerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [open, updatePosition]);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  if (!body) return null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={heading ? `Explain ${heading}` : 'More info'}
        aria-describedby={open ? tooltipId : undefined}
        onMouseEnter={show}
        onMouseLeave={scheduleHide}
        onFocus={show}
        onBlur={scheduleHide}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            setOpen(false);
          } else {
            show();
          }
        }}
        className={`no-print inline-flex items-center justify-center align-middle ml-1 text-[#7A8F86] hover:text-[#15803D] focus-visible:text-[#15803D] dark:text-[#789689] dark:hover:text-[#4ADE80] dark:focus-visible:text-[#4ADE80] transition-colors cursor-help rounded-full focus:outline-none focus-visible:ring-1 focus-visible:ring-[#15803D] dark:focus-visible:ring-[#4ADE80] shrink-0 ${className}`}
      >
        <HelpCircle style={{ width: size, height: size }} strokeWidth={2} />
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            id={tooltipId}
            role="tooltip"
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleHide}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: TOOLTIP_WIDTH,
              transform:
                coords.placement === 'top'
                  ? 'translate(-50%, -100%)'
                  : 'translate(-50%, 0)',
              zIndex: 120,
            }}
            className="no-print pointer-events-auto rounded-lg border border-[#D4DDD8] bg-[#111C18] px-3 py-2.5 text-left text-white shadow-xl dark:border-[#2C463B] dark:bg-[#172820] dark:text-[#EDF3F0]"
          >
            {heading && (
              <div className="text-[11px] font-semibold tracking-tight text-[#4ADE80] mb-1 leading-snug">
                {heading}
              </div>
            )}
            <p className="text-[11.5px] leading-relaxed text-[#E3ECE7] dark:text-[#C5D8CE] font-normal normal-case tracking-normal">
              {body}
            </p>
          </div>,
          document.body
        )}
    </>
  );
};
