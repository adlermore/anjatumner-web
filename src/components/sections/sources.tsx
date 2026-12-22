import { useTranslations } from "next-intl";

import { Icon, Logo } from "@/components/icon";
import { Reveal } from "@/components/reveal";
import { SectionHeading } from "@/components/section-heading";
import { mark } from "@/lib/rich";
import { UTILITIES, UTILITY_ICON } from "@/lib/site";

/** Where the data comes from: three utilities → the app → your phone. */
export function Sources() {
  const t = useTranslations("Sources");
  const features = useTranslations("Features");
  const pricing = useTranslations("Pricing");

  return (
    <section className="sec band" id="sources" data-nav="pricing">
      <div className="wrap">
        <SectionHeading big={t("big")} line={t.rich("line", mark)} intro={t("intro")} />

        <Reveal className="flow" pauseOffscreen>
          <ul className="col">
            {UTILITIES.map((utility) => (
              <li key={utility} className={utility}>
                <Icon name={UTILITY_ICON[utility]} />
                <span>{features(`items.${utility}.source`)}</span>
              </li>
            ))}
          </ul>

          {/* Each wire is drawn twice: a faint line and moving dashes on top. */}
          <svg className="wire" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 16.667C55 16.667 45 50 100 50" />
            <path d="M0 50H100" />
            <path d="M0 83.333C55 83.333 45 50 100 50" />
            <path className="dash" d="M0 16.667C55 16.667 45 50 100 50" />
            <path className="dash" d="M0 50H100" />
            <path className="dash" d="M0 83.333C55 83.333 45 50 100 50" />
          </svg>

          <div className="hub">
            <i />
            <i />
            <Logo />
            <small>{t("match")}</small>
          </div>

          <svg className="wire" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 50H100" />
            <path className="dash" d="M0 50H100" />
          </svg>

          <div className="you">
            <Icon name="bell" />
            <span>
              <b>{t("you")}</b>
              <small>{pricing("pro.title")}</small>
            </span>
          </div>
        </Reveal>

        <Reveal as="p" className="disc">
          {t("note")}
        </Reveal>
      </div>
    </section>
  );
}
