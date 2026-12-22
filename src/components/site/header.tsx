"use client";

import NextLink from "next/link";
import { motion, useScroll } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Logo } from "@/components/icon";
import { PowerButton } from "@/components/theme-toggle";
import { useScrolled } from "@/hooks/use-browser-state";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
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

export function Header() {
  const t = useTranslations();
  const locale = useLocale();
  const solid = useScrolled(16);
  const active = useActiveSection();
  const { scrollYProgress } = useScroll();

  return (
    <>
      <motion.div className="progress" aria-hidden="true" style={{ scaleX: scrollYProgress }} />

      {/* layoutRoot: the header is fixed, so the pill must ignore page scroll. */}
      <motion.header layoutRoot className={cn("top", solid && "solid")}>
        <div className="bar">
          <Link className="brand" href="/" aria-label={APP_NAME}>
            <Logo />
            <span>
              anjatumner<i>.am</i>
            </span>
          </Link>

          <nav aria-label={t("Nav.label")}>
            {NAV.map((id) => (
              <a key={id} href={`#${id}`} className={cn(active === id && "on")}>
                {t(`Nav.${id}`)}
                {active === id ? (
                  <motion.span layoutId="nav-pill" className="nav-pill" transition={PILL} />
                ) : null}
              </a>
            ))}
          </nav>

          <div className="tools">
            <div className="langs" role="group" aria-label={t("Common.language")}>
              {routing.locales.map((code) => (
                <NextLink
                  key={code}
                  href={localePath(code)}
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
