import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { Final } from "@/components/sections/final";
import { Footer } from "@/components/site/footer";
import { routing } from "@/i18n/routing";
import { getOutageFeed } from "@/lib/outages/feed";
import { outagesPath } from "@/lib/outages/format";
import { regionKey } from "@/lib/outages/regions";
import type { Scope } from "@/lib/outages/types";
import { APP_NAME } from "@/lib/site";

import { AboutData } from "./about-data";
import { OutagesExplorer } from "./outages-explorer";

/** The outage page of one place, or of all Armenia when `scope` is `null`. */
export async function OutagesPage({ scope }: { scope: Scope | null }) {
  const t = await getTranslations("Common");
  const feed = await getOutageFeed();

  return (
    <>
      <a className="skip" href="#main">
        {t("skip")}
      </a>
      <OutagesExplorer feed={feed} scope={scope}>
        <AboutData />
        <Final />
      </OutagesExplorer>
      <Footer />
    </>
  );
}

/** Title, description and the links between languages of an outage page. */
export async function outagesMetadata(scope: Scope | null): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations("Live.meta");
  const regions = await getTranslations("Regions");

  const place = scope ? regions(regionKey(scope)) : null;
  const title = `${place ? t("placeTitle", { place }) : t("title")} · ${APP_NAME}`;
  const description = place ? t("placeDescription", { place }) : t("description");

  return {
    title,
    description,
    alternates: {
      canonical: outagesPath(locale, scope),
      languages: {
        ...Object.fromEntries(routing.locales.map((code) => [code, outagesPath(code, scope)])),
        "x-default": outagesPath(routing.defaultLocale, scope),
      },
    },
    openGraph: {
      type: "website",
      siteName: APP_NAME,
      title,
      description,
      url: outagesPath(locale, scope),
      locale,
      images: [{ url: `/og/og-${locale}.png`, width: 1200, height: 630, alt: title }],
    },
  };
}
