"use client";

import NextLink from "next/link";
import { motion, useScroll } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Logo } from "@/components/icon";
import { PowerButton } from "@/components/theme-toggle";
import { useScrolled } from "@/hooks/use-browser-state";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { APP_NAME, LANGUAGES, localePath, STORE_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

const NAV = ["features", "alerts", "pricing", "faq"] as const;
type NavId = (typeof NAV)[number];

/** The pill glides between links like a physical switch: quick, no bounce. */
const PILL = { type: "spring", duration: 0.45, bounce: 0 } as const;

/**
 * Which part of the page crosses the middle of the screen. Sections name
 * their nav item in `data-nav` (several sections can share one item).
 */
function useActiveSection(): NavId | "" {
  const [active, setActive] = useState<NavId | "">("");

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(((entry.target as HTMLElement).dataset.nav ?? "") as NavId | "");
          }
        }
      },
      { rootMargin: "-45% 0px -54% 0px" },
    );
    document.querySelectorAll("[data-nav]").forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return active;
}

type HeaderProps = {
  /**
   * The page's address without the language ("/outages/arabkir"), on every
   * page but the landing. The language links keep it, and the section links
   * lead back to the landing.
   */
  path?: string;
  /** For a page that uses the whole width of the screen, like the map. */
  wide?: boolean;
};

export function Header({ path = "", wide = false }: HeaderProps) {
  const t = useTranslations();
  const locale = useLocale();
  const solid = useScrolled(16);
  const active = useActiveSection();
  const { scrollYProgress } = useScroll();

  const home = localePath(locale);
  const onMap = path.startsWith("/outages");
  // "/" + "/outages" must not become "//outages".
  const inLanguage = (code: Locale) =>
    localePath(code) === "/" ? path || "/" : localePath(code) + path;

  return (
    <>
      <motion.div className="progress" aria-hidden="true" style={{ scaleX: scrollYProgress }} />

      {/* layoutRoot: the header is fixed, so the pill must ignore page scroll. */}
      <motion.header layoutRoot className={cn("top", solid && "solid", wide && "wide")}>
        <div className="bar">
          <Link className="brand" href="/" aria-label={APP_NAME}>
            <Logo />
            <span>
              anjatumner<i>.am</i>
            </span>
          </Link>

          <nav aria-label={t("Nav.label")}>
            <Link
              href="/outages"
              className={cn("live", onMap && "on")}
              aria-current={onMap ? "page" : undefined}
            >
              <i aria-hidden="true" />
              {t("Nav.outages")}
              {onMap ? (
                <motion.span layoutId="nav-pill" className="nav-pill" transition={PILL} />
              ) : null}
            </Link>
            {NAV.map((id) => {
              const on = !path && active === id;
              const pill = on ? (
                <motion.span layoutId="nav-pill" className="nav-pill" transition={PILL} />
              ) : null;
              // On the landing these scroll the page; elsewhere they open it.
              return path ? (
                <NextLink key={id} href={`${home}#${id}`}>
                  {t(`Nav.${id}`)}
                </NextLink>
              ) : (
                <a key={id} href={`#${id}`} className={cn(on && "on")}>
                  {t(`Nav.${id}`)}
                  {pill}
                </a>
              );
            })}
          </nav>

          <div className="tools">
            <div className="langs" role="group" aria-label={t("Common.language")}>
              {routing.locales.map((code) => (
                <NextLink
                  key={code}
                  href={inLanguage(code)}
                  hrefLang={code}
                  lang={code}
                  aria-current={code === locale ? "page" : undefined}
                >
                  {LANGUAGES[code].short}
                </NextLink>
              ))}
            </div>
            <PowerButton label={t("Common.theme")} />
            <a className="get" href={STORE_URL}>
              {t("Common.download")}
            </a>
          </div>
        </div>
      </motion.header>
    </>
  );
}
