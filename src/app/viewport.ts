export interface ViewportMetrics {
  height: number;
  scale?: number;
}

const STANDALONE_CHROME_DELTA_LIMIT_PX = 140;
const PINCH_ZOOM_EPSILON = 0.02;
const COLD_START_SETTLE_DELAY_MS = 120;

export function computeAppViewportHeight(
  innerHeight: number,
  visualViewport?: ViewportMetrics | null,
  isTextInputFocused = false,
): number | null {
  if (!Number.isFinite(innerHeight) || innerHeight <= 0) {
    return null;
  }

  let height = innerHeight;
  if (visualViewport && !isTextInputFocused) {
    const scale = visualViewport.scale ?? 1;
    const vvHeight = visualViewport.height;
    const delta = innerHeight - vvHeight;
    // Ignore soft-keyboard shrinks (>140px) and pinch-zoom viewports so shell height stays stable.
    if (
      Number.isFinite(vvHeight) &&
      vvHeight > 0 &&
      Math.abs(scale - 1) < PINCH_ZOOM_EPSILON &&
      delta > 0 &&
      delta <= STANDALONE_CHROME_DELTA_LIMIT_PX
    ) {
      height = vvHeight;
    }
  }

  return Math.round(height);
}

export function isEditableElement(el: Element | null): boolean {
  if (!el) {
    return false;
  }
  const tag = el.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return Boolean((el as HTMLElement).isContentEditable);
}

export function installViewportHeightSync(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const apply = (): void => {
    const next = computeAppViewportHeight(
      window.innerHeight,
      window.visualViewport,
      isEditableElement(document.activeElement),
    );
    if (next === null) {
      return;
    }
    const value = `${next}px`;
    if (document.documentElement.style.getPropertyValue('--app-height') !== value) {
      document.documentElement.style.setProperty('--app-height', value);
    }
  };

  apply();

  let rafId: number | null = null;
  if (typeof window.requestAnimationFrame === 'function') {
    rafId = window.requestAnimationFrame(() => {
      rafId = null;
      apply();
    });
  }

  // Standalone Android WebAPKs can finish applying system-bar insets slightly after first frame.
  let timerId: number | null = window.setTimeout(() => {
    timerId = null;
    apply();
  }, COLD_START_SETTLE_DELAY_MS);

  const onViewportEvent = (): void => {
    apply();
  };

  window.addEventListener('resize', onViewportEvent, { passive: true });
  window.addEventListener('orientationchange', onViewportEvent, { passive: true });
  window.addEventListener('pageshow', onViewportEvent, { passive: true });
  document.addEventListener('visibilitychange', onViewportEvent);
  const vv = window.visualViewport;
  vv?.addEventListener('resize', onViewportEvent, { passive: true });

  return () => {
    if (rafId !== null && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    window.removeEventListener('resize', onViewportEvent);
    window.removeEventListener('orientationchange', onViewportEvent);
    window.removeEventListener('pageshow', onViewportEvent);
    document.removeEventListener('visibilitychange', onViewportEvent);
    vv?.removeEventListener('resize', onViewportEvent);
  };
}
