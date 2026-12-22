import { useTranslations } from "next-intl";

import { Icon } from "@/components/icon";
import { Reveal } from "@/components/reveal";
import { SectionHeading } from "@/components/section-heading";
import { mark } from "@/lib/rich";
import { UTILITIES, UTILITY_ICON } from "@/lib/site";

import { Spotlight } from "./spotlight";

/** Electricity, water and gas: the three things the app follows. */
export function Features() {
  const t = useTranslations("Features");

  return (
    <section className="sec" id="features" data-nav="features">
      <div className="wrap">
        <SectionHeading big={t("big")} line={t.rich("line", mark)} intro={t("intro")} />

        <Spotlight className="cards3">
          {UTILITIES.map((utility, i) => (
            <Reveal as="article" key={utility} index={i} className={`ucard ${utility}`}>
              <span className="tile">
                <Icon name={UTILITY_ICON[utility]} />
              </span>
              <h3>{t(`items.${utility}.title`)}</h3>
              <p>{t(`items.${utility}.text`)}</p>
              <span className="src">{t(`items.${utility}.source`)}</span>
              <Icon name={UTILITY_ICON[utility]} className="wm" />
            </Reveal>
          ))}
        </Spotlight>
      </div>
    </section>
  );
}
