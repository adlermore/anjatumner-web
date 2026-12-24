import NextLink from "next/link";
import { useLocale, useMessages, useTranslations } from "next-intl";

import { Icon } from "@/components/icon";
import { Reveal } from "@/components/reveal";
import { SectionHeading } from "@/components/section-heading";
import { ThemeSwitch } from "@/components/theme-toggle";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { mark } from "@/lib/rich";
import { LANGUAGES, localePath } from "@/lib/site";
import { cn } from "@/lib/utils";

import { OutageBoard } from "./outage-board";

/** The full outage list, followed by four small "also in the app" cards. */
export function Outages() {
  const t = useTranslations("List");

  return (
    <section className="sec" id="list" data-nav="features">
      <div className="wrap split">
        <div>
          <SectionHeading big={t("big")} line={t.rich("line", mark)} intro={t("intro")} />
          <Reveal as="p" className="to-map" index={2}>
            <Link href="/outages">
              <Icon name="pin" />
              {t("map")}
              <Icon name="chev" />
            </Link>
          </Reveal>
        </div>
        <OutageBoard />
      </div>
      <div className="wrap">
        <Extras />
      </div>
    </section>
  );
}

/** Each card demonstrates its own feature: the first two really work. */
function Extras() {
  const t = useTranslations("Extras");
  const common = useTranslations("Common");
  const locale = useLocale();
  const { fields } = useMessages().Extras.account;

  return (
    <div className="bento">
      <Reveal className="mini lang" index={0}>
        <div className="viz">
          {routing.locales.map((code) => (
            <NextLink
              key={code}
              href={localePath(code)}
              hrefLang={code}
              lang={code}
              className={cn(code === locale && "on")}
            >
              {LANGUAGES[code].name}
            </NextLink>
          ))}
        </div>
        <b>{t("languages.title")}</b>
        <span>{t("languages.text")}</span>
      </Reveal>

      <Reveal className="mini theme" index={1}>
        <div className="viz">
          <ThemeSwitch label={common("theme")} />
        </div>
        <b>{t("dark.title")}</b>
        <span>{t("dark.text")}</span>
      </Reveal>

      <Reveal className="mini text" index={2}>
        <div className="viz" aria-hidden="true">
          <i>{t("text.sample")}</i>
          <i>{t("text.sample")}</i>
          <i>{t("text.sample")}</i>
        </div>
        <b>{t("text.title")}</b>
        <span>{t("text.text")}</span>
      </Reveal>

      <Reveal className="mini acc" index={3}>
        <div className="viz">
          {fields.map((field) => (
            <s key={field}>{field}</s>
          ))}
        </div>
        <b>{t("account.title")}</b>
        <span>{t("account.text")}</span>
      </Reveal>
    </div>
  );
}
