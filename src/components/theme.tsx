"use client";

import { useLayoutEffect, useSyncExternalStore, type MouseEvent } from "react";
import { flushSync } from "react-dom";

import { DARK_QUERY, THEME_STORAGE_KEY, themeScript } from "@/lib/theme-script";

/**
 * Light / dark theme without a flash.
 *
 * A small script in <head> (src/lib/theme-script.ts) runs before the first
 * paint and puts the `dark` class on <html>, as the Next.js guide on
 * preventing flash recommends.
 * React reads the class back through `useIsDark`, so there is one source of
 * truth: the class on <html>.
 */

type Theme = "light" | "dark";

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null; // private mode
  }
}

const preferredTheme = (): Theme =>
  storedTheme() ?? (matchMedia(DARK_QUERY).matches ? "dark" : "light");

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  listeners.forEach((listener) => listener());
}

/** `true` while the dark theme is on. Always `false` on the server. */
export function useIsDark(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
}

/**
 * Switches the lights. With a pointer the new theme spreads in a circle from
 * the button; from the keyboard, or with reduced motion, it switches at once.
 */
export function toggleTheme(event?: MouseEvent<HTMLElement>) {
  const root = document.documentElement;
  const next: Theme = root.classList.contains("dark") ? "light" : "dark";
  const commit = () => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // private mode: the choice lasts until the page is closed
    }
    // Render synchronously so the view transition captures the final state.
    flushSync(() => applyTheme(next));
  };

  const fromKeyboard = !event || event.detail === 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || fromKeyboard || reduced) {
    commit();
    return;
  }

  const box = event.currentTarget.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

  root.classList.add("theming"); // pauses colour transitions while the circle grows
  const transition = document.startViewTransition(commit);
  transition.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: 700,
          easing: "cubic-bezier(.23,1,.32,1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    .catch(() => {});
  transition.finished.finally(() => root.classList.remove("theming"));
}

/**
 * Prints the theme script into <head>. The server sends a real script, which
 * the browser runs before the first paint. When React renders the tag again
 * on the client it is plain text, because scripts created by React never run
 * (the pattern from the Next.js guide on preventing flash).
 */
export function ThemeScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: themeScript }}
    />
  );
}

/** Keeps the class on <html> in step with the system setting and other tabs. */
export function ThemeSync() {
  useLayoutEffect(() => {
    // In development React re-creates <html> attributes once; put the class back.
    applyTheme(preferredTheme());

    const media = matchMedia(DARK_QUERY);
    const follow = () => applyTheme(preferredTheme());
    media.addEventListener("change", follow);
    window.addEventListener("storage", follow);
    return () => {
      media.removeEventListener("change", follow);
      window.removeEventListener("storage", follow);
    };
  }, []);

  return null;
}
