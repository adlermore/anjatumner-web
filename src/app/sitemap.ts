import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
import { outagesPath } from "@/lib/outages/format";
import { DISTRICTS, PROVINCES, type Scope } from "@/lib/outages/types";
import { localePath, ORIGIN } from "@/lib/site";

/** One entry per page and language, each pointing at its translations. */
export default function sitemap(): MetadataRoute.Sitemap {
  const inEveryLanguage = (path: (locale: (typeof routing.locales)[number]) => string) =>
    Object.fromEntries(routing.locales.map((locale) => [locale, ORIGIN + path(locale)]));

  const landing: MetadataRoute.Sitemap = routing.locales.map((locale) => ({
    url: ORIGIN + localePath(locale),
    changeFrequency: "monthly",
    priority: locale === routing.defaultLocale ? 1 : 0.8,
    alternates: { languages: inEveryLanguage(localePath) },
  }));

  // The outage pages: all of Armenia, Yerevan, and every district and province.
  const scopes: (Scope | null)[] = [null, "yerevan", ...DISTRICTS, ...PROVINCES];
  const outages: MetadataRoute.Sitemap = scopes.flatMap((scope) =>
    routing.locales.map((locale) => ({
      url: ORIGIN + outagesPath(locale, scope),
      changeFrequency: "always" as const,
      priority: scope === null ? 0.9 : 0.6,
      alternates: { languages: inEveryLanguage((code) => outagesPath(code, scope)) },
    })),
  );

  return [...landing, ...outages];
}
