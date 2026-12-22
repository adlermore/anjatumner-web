import { defineRouting } from "next-intl/routing";

/**
 * Armenian is the default language and lives at "/".
 * Russian and English live at "/ru" and "/en".
 * The language comes only from the address, so every visitor and every
 * search engine sees the same page at the same URL.
 */
export const routing = defineRouting({
  locales: ["hy", "ru", "en"],
  defaultLocale: "hy",
  localePrefix: "as-needed",
  localeDetection: false,
  localeCookie: false,
});

export type Locale = (typeof routing.locales)[number];
