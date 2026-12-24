import type { Locale } from "@/i18n/routing";
import { localePath } from "@/lib/site";

import { scopeFromSlug, scopeSlug } from "./regions";
import { HOUR, MINUTE } from "./timing";
import type { Scope } from "./types";

/**
 * Dates, hours and addresses of the outage pages. Everything is shown in
 * Armenia's time (UTC+4, no daylight saving), wherever the reader is.
 */

const TAGS: Record<Locale, string> = { hy: "hy-AM", ru: "ru-RU", en: "en-GB" };

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(locale: Locale, name: string, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}:${name}`;
  let found = formatters.get(key);
  if (!found) {
    found = new Intl.DateTimeFormat(TAGS[locale], { timeZone: "Asia/Yerevan", ...options });
    formatters.set(key, found);
  }
  return found;
}

const pad = (value: number) => String(value).padStart(2, "0");

/** "14:05". Plain arithmetic, so the server and every browser write the same. */
export function clock(time: number): string {
  const minutes = Math.floor((time + 4 * HOUR) / MINUTE) % (24 * 60);
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** "24 December". */
export const dateText = (locale: Locale, time: number): string =>
  formatter(locale, "date", { day: "numeric", month: "long" }).format(time);

/** "Thursday". */
export const weekdayText = (locale: Locale, time: number): string =>
  formatter(locale, "weekday", { weekday: "long" }).format(time);

/** "Thu 24": a day in a row of day buttons. */
export function shortDay(locale: Locale, time: number): string {
  const weekday = formatter(locale, "short", { weekday: "short" }).format(time);
  const day = formatter(locale, "day", { day: "numeric" }).format(time);
  return `${weekday} ${day}`;
}

export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/* ---------------------------------------------------------------- addresses */

/** "/ru/outages/arabkir": the page of a place, or of all Armenia. */
export function outagesPath(locale: Locale, scope: Scope | null): string {
  const home = localePath(locale);
  return `${home === "/" ? "" : home}/outages${scope ? `/${scopeSlug(scope)}` : ""}`;
}

/** The same without the language: what the header adds to each language's home. */
export const outagesRoute = (scope: Scope | null): string =>
  `/outages${scope ? `/${scopeSlug(scope)}` : ""}`;

/** The place a page address names: "/ru/outages/arabkir" → "arabkir". */
export function scopeFromPath(pathname: string): Scope | null {
  const slug = /\/outages\/([^/]+)\/?$/.exec(pathname)?.[1];
  return scopeFromSlug(slug);
}
