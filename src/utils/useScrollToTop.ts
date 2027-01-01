import { useLayoutEffect } from 'react';

/**
 * Resets viewport scroll to the very top across Chrome Android, iOS Safari,
 * and desktop browsers.
 */
export function scrollToTop(): void {
  if (typeof window === 'undefined') return;
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

/**
 * Resets scroll synchronously before paint whenever the navigation key changes,
 * plus one animation-frame safeguard against Android Chrome touch-scroll momentum.
 */
export function useScrollToTop(navigationKey: string | number | boolean): void {
  useLayoutEffect(() => {
    scrollToTop();
    const rafId = window.requestAnimationFrame(() => {
      scrollToTop();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [navigationKey]);
}
