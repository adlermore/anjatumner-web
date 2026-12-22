import { routing, type Locale } from "@/i18n/routing";

/** Facts about the app and the site that do not depend on the language. */

export const ORIGIN = "https://anjatumner.am";
export const APP_NAME = "Anjatumner";
export const APP_ID = "6844622644";
export const STORE_URL = `https://apps.apple.com/app/id${APP_ID}`;
export const SUPPORT_EMAIL = "support@anjatumner.am";
export const DEVELOPER = "Hayk Petrosyan";

export const LANGUAGES: Record<Locale, { name: string; short: string }> = {
  hy: { name: "Հայերեն", short: "ՀԱՅ" },
  ru: { name: "Русский", short: "РУС" },
  en: { name: "English", short: "ENG" },
};

/** "/" for Armenian, "/ru" and "/en" for the others. */
export function localePath(locale: Locale): string {
  return locale === routing.defaultLocale ? "/" : `/${locale}`;
}

/** Apple publishes its badge in Russian and English, but not in Armenian. */
export function badgeLanguage(locale: Locale): "ru" | "en" {
  return locale === "ru" ? "ru" : "en";
}

/** Support, privacy and terms are served by the app's own server. */
export function legalUrl(locale: Locale, page: "support" | "privacy" | "terms") {
  return `${ORIGIN}/${locale}/${page}`;
}

/* ------------------------------------------------------------ utilities */

export const UTILITIES = ["el", "wa", "ga"] as const;
export type Utility = (typeof UTILITIES)[number];

export const UTILITY_ICON = { el: "bolt", wa: "drop", ga: "flame" } as const;

/* ------------------------------------------- the outage story (hero, alerts) */

export const STORY_STATES = ["plan", "off", "back"] as const;
export type StoryState = (typeof STORY_STATES)[number];

export const STORY: Record<StoryState, { time: string; color: string }> = {
  plan: { time: "20:00", color: "#FFC23D" },
  off: { time: "10:00", color: "#F0604F" },
  back: { time: "12:04", color: "#35D08F" },
};

/** How long each step of the hero demo stays on screen. */
export const STORY_STEP_MS = 4600;

/* ------------------------------------------------------- example outage list */

export type OutageWhen = "now" | "plan";

/** Place and address of each row come from the messages (`List.rows`). */
export const OUTAGES: ReadonlyArray<{ type: Utility; time: string; when: OutageWhen }> = [
  { type: "el", time: "10:00 – 12:00", when: "plan" },
  { type: "wa", time: "11:00 – 17:00", when: "plan" },
  { type: "el", time: "09:30 – 13:00", when: "now" },
  { type: "ga", time: "09:00 – 21:00", when: "plan" },
  { type: "wa", time: "10:00 – 16:00", when: "now" },
  { type: "el", time: "11:00 – 15:00", when: "plan" },
];

/** Which address of the example notice (`Exact.addresses`) is the visitor's. */
export const MATCHED_ADDRESS_INDEX = 3;

/* ------------------------------------------------------------------- prices */

/** Prices of the Armenian App Store, in US dollars. */
export const PLANS = [
  { id: "m1", months: 1, price: 0.59 },
  { id: "m6", months: 6, price: 1.79 },
  { id: "m12", months: 12, price: 2.79 },
] as const;

export const usd = (value: number) => `$${value.toFixed(2)}`;

/** Saving against paying month by month, in whole percent. */
export function saving(plan: (typeof PLANS)[number]): number {
  return Math.round((1 - plan.price / (PLANS[0].price * plan.months)) * 100);
}
