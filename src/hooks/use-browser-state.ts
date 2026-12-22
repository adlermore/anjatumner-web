"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, type RefObject } from "react";

/**
 * Small hooks that read a changing browser value. They use
 * `useSyncExternalStore`, so the server render and the first client render
 * agree (on the server every hook returns its "nothing special" value).
 */

/** `true` while the CSS media query matches. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => false,
  );
}

/** A mouse or trackpad: the only case where hover and pointer effects make sense. */
export const useFinePointer = () => useMediaQuery("(hover: hover) and (pointer: fine)");

/**
 * The visitor asked the system for less motion. Unlike motion's own hook this
 * one is `false` during hydration and updates right after, so the server and
 * the client always render the same markup first.
 */
export const usePrefersReducedMotion = () => useMediaQuery("(prefers-reduced-motion: reduce)");

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** `false` while the tab is in the background. */
export function usePageVisible(): boolean {
  return useSyncExternalStore(
    subscribeToVisibility,
    () => !document.hidden,
    () => true,
  );
}

function subscribeToScroll(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}

/** `true` once the page is scrolled further than `threshold` pixels. */
export function useScrolled(threshold: number): boolean {
  return useSyncExternalStore(
    subscribeToScroll,
    () => window.scrollY > threshold,
    () => false,
  );
}

/**
 * `false` once the browser reports that the element is far from the screen;
 * `true` before that. Starting from `true` matters: endless animations are
 * paused while this is `false`, and a page whose JavaScript has not loaded
 * (or never will) must not sit there frozen.
 */
export function useNearViewport(ref: RefObject<Element | null>, margin = "80px"): boolean {
  const [near, setNear] = useState(true);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      rootMargin: margin,
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, margin]);

  return near;
}
