import { useLocale, useMessages, useTranslations } from "next-intl";

import { Hero } from "@/components/hero/hero";
import { Alerts } from "@/components/sections/alerts";
import { Exact } from "@/components/sections/exact";
import { Faq, FAQ_IDS } from "@/components/sections/faq";
import { Features } from "@/components/sections/features";
import { Final } from "@/components/sections/final";
import { Outages } from "@/components/sections/outages";
import { Pricing } from "@/components/sections/pricing";
import { Sources } from "@/components/sections/sources";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { StickyBar } from "@/components/site/sticky-bar";
import { routing } from "@/i18n/routing";
import { plainText } from "@/lib/rich";
import { localePath, ORIGIN, STORE_URL } from "@/lib/site";

export default function HomePage() {
  const t = useTranslations("Common");

  return (
    <>
      <a className="skip" href="#main">
        {t("skip")}
      </a>
      <Header />

      <main id="main">
        <Hero />
        <Features />
        <Exact />
        <Outages />
        <Alerts />
        <Pricing />
        <Sources />
        <Faq />
        <Final />
      </main>

      <Footer />
      <StickyBar />
      <StructuredData />
    </>
  );
}

/** Tells search engines that this is an iOS app and gives them the FAQ. */
function StructuredData() {
  const locale = useLocale();
  const messages = useMessages();

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "Anjatumner: Outage Alerts",
        operatingSystem: "iOS 15.0+",
        applicationCategory: "UtilitiesApplication",
        description: messages.Meta.description,
        inLanguage: routing.locales,
        url: ORIGIN + localePath(locale),
        installUrl: STORE_URL,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQ_IDS.map((id) => ({
          "@type": "Question",
          name: messages.Faq.items[id].q,
          acceptedAnswer: { "@type": "Answer", text: plainText(messages.Faq.items[id].a) },
        })),
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      // "<" is escaped so the data can never close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
