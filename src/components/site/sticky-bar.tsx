"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Logo } from "@/components/icon";
import { APP_NAME, STORE_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * Download bar for phones (CSS shows it only on narrow screens). It appears
 * once the hero's button has scrolled away and hides again at the final call
 * to action, so there is always exactly one download button in view.
 */
export function StickyBar() {
  const t = useTranslations("Common");
  const [show, setShow] = useState(false);

  useEffect(() => {
    const heroCta = document.querySelector(".hero .cta");
    const final = document.querySelector(".final");
    if (!heroCta || !final) return;

    let heroSeen = true;
    let finalSeen = false;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === heroCta) heroSeen = entry.isIntersecting;
        else finalSeen = entry.isIntersecting;
      }
      setShow(!heroSeen && !finalSeen);
    });
    observer.observe(heroCta);
    observer.observe(final);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={cn("dock", show && "show")} inert={!show}>
      <Logo />
      <span className="grow">
        <b>{APP_NAME}</b>
        <small>{t("sticky")}</small>
      </span>
      <a className="get" href={STORE_URL}>
        {t("download")}
      </a>
    </div>
  );
}
