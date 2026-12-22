import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
import { localePath, ORIGIN } from "@/lib/site";

/** One entry per language, each pointing at its translations. */
export default function sitemap(): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(
    routing.locales.map((locale) => [locale, ORIGIN + localePath(locale)]),
  );

  return routing.locales.map((locale) => ({
    url: ORIGIN + localePath(locale),
    changeFrequency: "monthly",
    priority: locale === routing.defaultLocale ? 1 : 0.8,
    alternates: { languages },
  }));
}
