import type { Metadata, Viewport } from "next";
import { Manrope, Montserrat, Noto_Sans_Armenian } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";

import { Providers } from "@/components/providers";
import { ThemeScript } from "@/components/theme";
import { routing } from "@/i18n/routing";
import { APP_ID, APP_NAME, localePath, ORIGIN } from "@/lib/site";

import "../globals.css";

/* Montserrat for headlines, Manrope for text. Neither has Armenian letters,
   so Noto Sans Armenian follows them in the font stacks (see globals.css).
   The automatic fallback faces are off: they would catch Armenian text
   before Noto does. */
const montserrat = Montserrat({
  subsets: ["latin", "cyrillic"],
  weight: ["700", "800"],
  variable: "--font-montserrat",
  display: "swap",
  adjustFontFallback: false,
});
const manrope = Manrope({
  subsets: ["latin", "cyrillic"],
  weight: ["500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
  adjustFontFallback: false,
});
const notoArmenian = Noto_Sans_Armenian({
  subsets: ["armenian"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-noto-armenian",
  display: "swap",
  adjustFontFallback: false,
});

/* Sections below the first screen wait for JavaScript to reveal them.
   Without JavaScript they are simply shown. */
const noScriptStyles = `
[data-reveal], .sh .big > span, .sh .line, .sh .intro, .sh.fin { opacity: 1 !important; transform: none !important; }
.sh mark { background-size: 100% 100% !important; color: #10302B !important; }
.mini.acc s::after { transform: none !important; }
.timeline { --p: 1 !important; }
.ans[hidden] { display: block !important; height: auto !important; }
`;

/** One static page per language. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations("Meta");
  const title = t("title");
  const description = t("description");

  return {
    metadataBase: new URL(ORIGIN),
    title,
    description,
    applicationName: APP_NAME,
    alternates: {
      canonical: localePath(locale),
      languages: {
        ...Object.fromEntries(routing.locales.map((code) => [code, localePath(code)])),
        "x-default": "/",
      },
    },
    openGraph: {
      type: "website",
      siteName: APP_NAME,
      title,
      description,
      url: localePath(locale),
      locale,
      images: [{ url: `/og/og-${locale}.png`, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image" },
    // Shows "Open in the App Store" at the top of Safari on iPhone.
    itunes: { appId: APP_ID },
  };
}

export const viewport: Viewport = {
  themeColor: "#06231F",
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await getLocale();

  return (
    <html
      lang={locale}
      className={`${montserrat.variable} ${manrope.variable} ${notoArmenian.variable}`}
      data-scroll-behavior="smooth"
      // The theme script adds the `dark` class before React starts.
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
        <noscript>
          <style dangerouslySetInnerHTML={{ __html: noScriptStyles }} />
        </noscript>
      </head>
      <body>
        <NextIntlClientProvider>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
