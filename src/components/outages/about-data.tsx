import { useTranslations } from "next-intl";

import { Icon } from "@/components/icon";
import { Reveal } from "@/components/reveal";
import { Link } from "@/i18n/navigation";
import { regionKey, scopeSlug } from "@/lib/outages/regions";
import { DISTRICTS, PROVINCES, type Scope } from "@/lib/outages/types";
import { UTILITIES, UTILITY_ICON, type Utility } from "@/lib/site";

/** Where each company publishes its notices. */
const NOTICES: Record<Utility, string> = {
  el: "https://www.ena.am/Info.aspx?id=5&lang=1",
  wa: "https://www.veolia.am/hy/consumers/jranjatowmner",
  ga: "https://armenia-am.gazprom.com/notice/announcement/plan/",
};

/**
 * Under the list: where the outages come from, and a link to the page of
 * every place, for people and for search engines.
 */
export function AboutData() {
  const t = useTranslations("Live");
  const regions = useTranslations("Regions");
  const utilities = useTranslations("Utility");

  const places = (ids: readonly Scope[]) => (
    <ul>
      {ids.map((id) => (
        <li key={id}>
          <Link href={`/outages/${scopeSlug(id)}`}>{regions(regionKey(id))}</Link>
        </li>
      ))}
    </ul>
  );

  return (
    <section className="sec band ox-about">
      <div className="wrap">
        <Reveal className="ox-about-text">
          <h2>{t("about.title")}</h2>
          <p>{t("about.text")}</p>
        </Reveal>

        <Reveal as="ul" className="ox-sources" index={1}>
          {UTILITIES.map((id) => (
            <li key={id}>
              <span className={`tile ${id}`}>
                <Icon name={UTILITY_ICON[id]} />
              </span>
              <b>{utilities(id)}</b>
              <span>{t(`sources.${id}`)}</span>
              <a href={NOTICES[id]} target="_blank" rel="noreferrer">
                {t("about.notices")}
              </a>
            </li>
          ))}
        </Reveal>

        <Reveal as="div" className="ox-index" index={2}>
          <h2>{t("about.places")}</h2>
          <nav aria-label={t("about.places")}>
            <div>
              <h3>
                <Link href="/outages/yerevan">{regions("yerevan")}</Link>
              </h3>
              {places(DISTRICTS)}
            </div>
            <div>
              <h3>{t("about.provinces")}</h3>
              {places(PROVINCES)}
            </div>
          </nav>
        </Reveal>
      </div>
    </section>
  );
}
