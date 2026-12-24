import { useLocale, useTranslations } from "next-intl";

import { Logo } from "@/components/icon";
import { Link } from "@/i18n/navigation";
import { APP_NAME, DEVELOPER, legalUrl, SUPPORT_EMAIL } from "@/lib/site";

export function Footer() {
  const t = useTranslations("Footer");
  const locale = useLocale();

  return (
    <footer className="site-footer">
      <div className="wrap foot">
        <Link className="brand" href="/" aria-label={APP_NAME}>
          <Logo />
          <span>
            anjatumner<i>.am</i>
          </span>
        </Link>
        <nav aria-label={t("label")}>
          <Link href="/outages">{t("map")}</Link>
          <a href={legalUrl(locale, "support")}>{t("support")}</a>
          <a href={legalUrl(locale, "privacy")}>{t("privacy")}</a>
          <a href={legalUrl(locale, "terms")}>{t("terms")}</a>
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </nav>
        <p>
          <span>{t("note")}</span>
          <span>© 2026 {DEVELOPER}</span>
        </p>
      </div>
    </footer>
  );
}
