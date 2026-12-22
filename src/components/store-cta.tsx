import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";

import { badgeLanguage, STORE_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * The official "Download on the App Store" badge and, on desktop, a QR code
 * that opens the same page on the visitor's iPhone.
 */
export function StoreCta({ className, eager = false }: { className?: string; eager?: boolean }) {
  const t = useTranslations("Common");
  const locale = useLocale();

  return (
    <div className={cn("cta", className)}>
      <a className="badge" href={STORE_URL}>
        <Image
          src={`/badges/badge-white-${badgeLanguage(locale)}.svg`}
          width={168}
          height={56}
          alt={t("badgeAlt")}
          loading={eager ? "eager" : "lazy"}
          unoptimized
        />
      </a>
      <div className="qr">
        <Image
          src="/qr.svg"
          width={64}
          height={64}
          alt=""
          loading={eager ? "eager" : "lazy"}
          unoptimized
        />
        <span>{t("qr")}</span>
      </div>
    </div>
  );
}
