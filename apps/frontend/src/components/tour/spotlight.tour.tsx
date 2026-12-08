'use client';

import React, {
  FC,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import clsx from 'clsx';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  hasSeenPanelTour,
  markPanelTourSeen,
  openPanelTour,
  PANEL_TOUR_STEPS,
  TOUR_START_EVENT,
  TourPlacement,
  TourStep,
} from '@gitroom/frontend/components/tour/tour.steps';

const DEFAULT_CARD_WIDTH = 340;
const DEFAULT_CARD_HEIGHT = 220;
const VIEWPORT_MARGIN = 12;
const TARGET_GAP = 14;

function findVisibleElement(selector: string): HTMLElement | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const elements = document.querySelectorAll(selector);
  for (let i = 0; i < elements.length; i += 1) {
    const el = elements[i];
    if (!(el instanceof HTMLElement)) {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      continue;
    }
    const style = window.getComputedStyle(el);
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.opacity === '0'
    ) {
      continue;
    }
    return el;
  }
  return null;
}

function resolveActiveSteps(): TourStep[] {
  return PANEL_TOUR_STEPS.filter(
    (step) => step.selector === null || Boolean(findVisibleElement(step.selector))
  );
}

function isElementInViewport(rect: DOMRect): boolean {
  return (
    rect.top >= 0 &&
    rect.left >= 0 &&
    rect.bottom <= window.innerHeight &&
    rect.right <= window.innerWidth
  );
}

function getOppositePlacement(placement: TourPlacement): TourPlacement {
  switch (placement) {
    case 'top':
      return 'bottom';
    case 'bottom':
      return 'top';
    case 'left':
      return 'right';
    case 'right':
      return 'left';
    default:
      return 'center';
  }
}

function computeCardPosition(
  targetRect: DOMRect | null,
  placement: TourPlacement,
  cardWidth: number,
  cardHeight: number
): { left: number; top: number } {
  if (typeof window === 'undefined') {
    return { left: VIEWPORT_MARGIN, top: VIEWPORT_MARGIN };
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxLeft = Math.max(VIEWPORT_MARGIN, vw - cardWidth - VIEWPORT_MARGIN);
  const maxTop = Math.max(VIEWPORT_MARGIN, vh - cardHeight - VIEWPORT_MARGIN);

  if (!targetRect || placement === 'center') {
    return {
      left: Math.round(Math.max(VIEWPORT_MARGIN, (vw - cardWidth) / 2)),
      top: Math.round(Math.max(VIEWPORT_MARGIN, (vh - cardHeight) / 2)),
    };
  }

  const candidateFor = (side: Exclude<TourPlacement, 'center'>) => {
    switch (side) {
      case 'right':
        return {
          left: targetRect.right + TARGET_GAP,
          top: targetRect.top + targetRect.height / 2 - cardHeight / 2,
        };
      case 'left':
        return {
          left: targetRect.left - cardWidth - TARGET_GAP,
          top: targetRect.top + targetRect.height / 2 - cardHeight / 2,
        };
      case 'bottom':
        return {
          left: targetRect.left + targetRect.width / 2 - cardWidth / 2,
          top: targetRect.bottom + TARGET_GAP,
        };
      case 'top':
        return {
          left: targetRect.left + targetRect.width / 2 - cardWidth / 2,
          top: targetRect.top - cardHeight - TARGET_GAP,
        };
    }
  };

  const fitsViewport = (pos: { left: number; top: number }) =>
    pos.left >= VIEWPORT_MARGIN &&
    pos.left + cardWidth <= vw - VIEWPORT_MARGIN &&
    pos.top >= VIEWPORT_MARGIN &&
    pos.top + cardHeight <= vh - VIEWPORT_MARGIN;

  const opposite = getOppositePlacement(placement);
  const allSides: Array<Exclude<TourPlacement, 'center'>> = [
    'right',
    'bottom',
    'top',
    'left',
  ];
  const orderedSides: Array<Exclude<TourPlacement, 'center'>> = [
    placement,
    ...(opposite !== 'center' && opposite !== placement ? [opposite] : []),
    ...allSides.filter((s) => s !== placement && s !== opposite),
  ];

  let chosen = candidateFor(placement);
  for (const side of orderedSides) {
    const pos = candidateFor(side);
    if (fitsViewport(pos)) {
      chosen = pos;
      break;
    }
  }

  return {
    left: Math.round(Math.min(Math.max(chosen.left, VIEWPORT_MARGIN), maxLeft)),
    top: Math.round(Math.min(Math.max(chosen.top, VIEWPORT_MARGIN), maxTop)),
  };
}

export const SpotlightTour: FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useT();

  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [cardPos, setCardPos] = useState<{ left: number; top: number }>({
    left: VIEWPORT_MARGIN,
    top: VIEWPORT_MARGIN,
  });

  const cardRef = useRef<HTMLDivElement | null>(null);
  const autoStartedRef = useRef(false);
  const pendingManualStartRef = useRef(false);

  const currentStep = isOpen ? steps[stepIndex] || null : null;

  useEffect(() => {
    setMounted(true);
  }, []);

  const startTourNow = useCallback(() => {
    const active = resolveActiveSteps();
    if (active.length === 0) {
      return;
    }
    setSteps(active);
    setStepIndex(0);
    setIsOpen(true);
  }, []);

  const finishTour = useCallback(() => {
    markPanelTourSeen();
    setIsOpen(false);
    setTargetRect(null);
  }, []);

  const goNext = useCallback(() => {
    if (stepIndex >= steps.length - 1) {
      finishTour();
      return;
    }
    setStepIndex((prev) => prev + 1);
  }, [stepIndex, steps.length, finishTour]);

  const goBack = useCallback(() => {
    setStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  // One-time auto-start for first-time authenticated panel visitors
  useEffect(() => {
    if (!mounted || typeof window === 'undefined') {
      return;
    }
    if (autoStartedRef.current || isOpen) {
      return;
    }
    if (window.opener) {
      return;
    }
    if (hasSeenPanelTour()) {
      return;
    }
    if (searchParams.get('onboarding')) {
      return;
    }
    if (pathname.startsWith('/admin') || pathname.startsWith('/err')) {
      return;
    }

    if (pathname === '/launches') {
      let elapsed = 0;
      const pollMs = 200;
      const maxWaitMs = 4000;
      const timer = window.setInterval(() => {
        elapsed += pollMs;
        const ready = Boolean(findVisibleElement('[data-tour="calendar-area"]'));
        if (ready || elapsed >= maxWaitMs) {
          window.clearInterval(timer);
          if (!autoStartedRef.current && !hasSeenPanelTour()) {
            autoStartedRef.current = true;
            startTourNow();
          }
        }
      }, pollMs);

      return () => window.clearInterval(timer);
    }

    const timer = window.setTimeout(() => {
      if (!autoStartedRef.current && !hasSeenPanelTour()) {
        autoStartedRef.current = true;
        startTourNow();
      }
    }, 600);

    return () => window.clearTimeout(timer);
  }, [mounted, pathname, searchParams, isOpen, startTourNow]);

  // Manual replay trigger via custom event
  useEffect(() => {
    if (!mounted || typeof window === 'undefined') {
      return;
    }
    const handleStartEvent = () => {
      if (pathname !== '/launches') {
        pendingManualStartRef.current = true;
        router.push('/launches');
        return;
      }
      startTourNow();
    };

    window.addEventListener(TOUR_START_EVENT, handleStartEvent);
    return () => window.removeEventListener(TOUR_START_EVENT, handleStartEvent);
  }, [mounted, pathname, router, startTourNow]);

  // Complete pending manual start after navigating to /launches
  useEffect(() => {
    if (!mounted || !pendingManualStartRef.current || pathname !== '/launches') {
      return;
    }

    let elapsed = 0;
    const pollMs = 150;
    const maxWaitMs = 2500;

    const timer = window.setInterval(() => {
      elapsed += pollMs;
      const ready = Boolean(findVisibleElement('[data-tour="calendar-area"]'));
      if (ready || elapsed >= maxWaitMs) {
        window.clearInterval(timer);
        pendingManualStartRef.current = false;
        startTourNow();
      }
    }, pollMs);

    return () => window.clearInterval(timer);
  }, [mounted, pathname, startTourNow]);

  // Update target rectangle & card position when step or viewport changes
  const updateTargetAndCard = useCallback(() => {
    if (!isOpen || !currentStep) {
      return;
    }
    const cardWidth = cardRef.current?.offsetWidth || DEFAULT_CARD_WIDTH;
    const cardHeight = cardRef.current?.offsetHeight || DEFAULT_CARD_HEIGHT;

    if (!currentStep.selector) {
      setTargetRect(null);
      setCardPos(computeCardPosition(null, 'center', cardWidth, cardHeight));
      return;
    }

    const el = findVisibleElement(currentStep.selector);
    if (!el) {
      setTargetRect(null);
      setCardPos(computeCardPosition(null, 'center', cardWidth, cardHeight));
      return;
    }

    const rect = el.getBoundingClientRect();
    setTargetRect(rect);
    setCardPos(
      computeCardPosition(rect, currentStep.placement, cardWidth, cardHeight)
    );
  }, [isOpen, currentStep]);

  useLayoutEffect(() => {
    if (!isOpen || !currentStep) {
      return;
    }

    let scrollTimer: number | undefined;
    let rafId: number | undefined;

    if (currentStep.selector) {
      const el = findVisibleElement(currentStep.selector);
      if (el) {
        const rect = el.getBoundingClientRect();
        if (!isElementInViewport(rect)) {
          el.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
            inline: 'nearest',
          });
          scrollTimer = window.setTimeout(() => {
            updateTargetAndCard();
          }, 250);
        }
      }
    }

    updateTargetAndCard();
    rafId = window.requestAnimationFrame(updateTargetAndCard);

    const handleReposition = () => updateTargetAndCard();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      if (scrollTimer !== undefined) {
        window.clearTimeout(scrollTimer);
      }
      if (rafId !== undefined) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen, currentStep, stepIndex, updateTargetAndCard]);

  // Keyboard navigation while tour is open
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishTour();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goBack();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, finishTour, goNext, goBack]);

  if (!mounted || !isOpen || !currentStep) {
    return null;
  }

  const padding = currentStep.padding ?? 8;
  const cutoutX = targetRect ? Math.max(0, targetRect.left - padding) : 0;
  const cutoutY = targetRect ? Math.max(0, targetRect.top - padding) : 0;
  const cutoutW = targetRect
    ? Math.max(0, targetRect.width + padding * 2)
    : 0;
  const cutoutH = targetRect
    ? Math.max(0, targetRect.height + padding * 2)
    : 0;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  return createPortal(
    <>
      <svg
        className="fixed inset-0 w-full h-full z-[9990] pointer-events-auto"
        aria-hidden="true"
      >
        <defs>
          <mask id="postla-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={cutoutX}
                y={cutoutY}
                width={cutoutW}
                height={cutoutH}
                rx={12}
                ry={12}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(2, 6, 23, 0.72)"
          mask="url(#postla-spotlight-mask)"
        />
      </svg>

      {targetRect && (
        <div
          aria-hidden="true"
          className="fixed z-[9990] pointer-events-none rounded-[12px] border-2 border-[#14b8a6] shadow-[0_0_0_4px_rgba(20,184,166,0.22)] transition-all duration-200 ease-out"
          style={{
            left: cutoutX,
            top: cutoutY,
            width: cutoutW,
            height: cutoutH,
          }}
        />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="postla-tour-title"
        className="fixed z-[9991] w-[340px] max-w-[calc(100vw-24px)] rounded-[16px] bg-newBgColorInner border border-newBorder text-newTextColor shadow-menu p-[18px] transition-all duration-200 ease-out"
        style={{
          left: cardPos.left,
          top: cardPos.top,
        }}
      >
        <div className="flex items-center justify-between gap-[8px]">
          <span className="bg-boxFocused text-textItemFocused text-[11.5px] font-[600] px-[8px] py-[2px] rounded-full">
            {stepIndex + 1} / {steps.length}
          </span>
          <button
            type="button"
            onClick={finishTour}
            aria-label={t('tour_close', 'Close tour')}
            className="w-[26px] h-[26px] rounded-[8px] flex items-center justify-center text-textItemBlur hover:text-newTextColor hover:bg-boxHover transition-colors cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
            >
              <path
                d="M10.5 3.5L3.5 10.5M3.5 3.5L10.5 10.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <h3
          id="postla-tour-title"
          className="text-[15.5px] font-[600] tracking-[-0.01em] text-newTextColor mt-[10px]"
        >
          {t(currentStep.titleKey, currentStep.titleFallback)}
        </h3>

        <p className="text-[13px] leading-[1.55] text-textItemBlur mt-[6px]">
          {t(currentStep.descriptionKey, currentStep.descriptionFallback)}
        </p>

        <div className="flex items-center gap-[5px] mt-[14px]">
          {steps.map((step, idx) => (
            <span
              key={step.id}
              className={clsx(
                'h-[6px] rounded-full transition-all duration-200',
                idx === stepIndex
                  ? 'w-[18px] bg-btnPrimary'
                  : 'w-[6px] bg-newBorder'
              )}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-[8px] mt-[16px] pt-[12px] border-t border-newBorder">
          <div>
            {!isLast && (
              <button
                type="button"
                onClick={finishTour}
                className="text-[12.5px] font-[500] text-textItemBlur hover:text-newTextColor transition-colors cursor-pointer"
              >
                {t('tour_skip', 'Skip')}
              </button>
            )}
          </div>
          <div className="flex items-center gap-[8px]">
            {!isFirst && (
              <button
                type="button"
                onClick={goBack}
                className="h-[32px] px-[12px] rounded-[8px] bg-btnSimple text-btnText text-[12.5px] font-[600] hover:opacity-90 transition-opacity cursor-pointer"
              >
                {t('tour_back', 'Back')}
              </button>
            )}
            <button
              type="button"
              onClick={goNext}
              className="h-[32px] px-[14px] rounded-[8px] bg-btnPrimary text-white text-[12.5px] font-[600] hover:opacity-90 transition-opacity cursor-pointer"
            >
              {isLast ? t('tour_finish', 'Got it') : t('tour_next', 'Next')}
            </button>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
};

export const TourTriggerButton: FC = () => {
  const t = useT();
  const label = t('tour_restart_tooltip', 'Quick Tour');

  return (
    <button
      type="button"
      onClick={openPanelTour}
      aria-label={label}
      data-tooltip-id="tooltip"
      data-tooltip-content={label}
      className="flex items-center justify-center text-textItemBlur hover:text-newTextColor transition-colors cursor-pointer select-none"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="21"
        height="21"
        viewBox="0 0 24 24"
        fill="none"
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polygon
          points="15.5 8.5 13.7 13.7 8.5 15.5 10.3 10.3 15.5 8.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
};
