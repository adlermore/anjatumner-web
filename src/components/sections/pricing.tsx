import { useMessages, useTranslations } from "next-intl";

import { Icon } from "@/components/icon";
import { Reveal } from "@/components/reveal";
import { SectionHeading } from "@/components/section-heading";
import { mark } from "@/lib/rich";
import { PLANS, saving, usd } from "@/lib/site";
import { cn } from "@/lib/utils";

/** Free to look at; a small subscription for alerts. */
export function Pricing() {
  const t = useTranslations("Pricing");
  const { ticks } = useMessages().Pricing.free;

  return (
    <section className="sec" id="pricing" data-nav="pricing">
      <div className="wrap">
        <SectionHeading big={t("big")} line={t.rich("line", mark)} />

        <div className="tiers">
          <Reveal className="tier">
            <h3>{t("free.title")}</h3>
            <p>{t("free.text")}</p>
            <div className="zero">$0</div>
            <ul className="ticks">
              {ticks.map((tick) => (
                <li key={tick}>
                  <Icon name="check" />
                  <span>{tick}</span>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal className="tier pro" index={1} pauseOffscreen>
            <div className="pro-in">
              <h3>
                <Icon name="bell" />
                {t("pro.title")}
              </h3>
              <p>{t("pro.text")}</p>

              <div className="prices">
                {PLANS.map((plan) => {
                  const best = plan === PLANS[PLANS.length - 1];
                  return (
                    <div
                      key={plan.id}
                      className={cn("price", best && "best")}
                      data-tag={best ? t("best") : undefined}
                    >
                      <small>{t(`periods.${plan.id}`)}</small>
                      <b>{usd(plan.price)}</b>
                      {plan.months > 1 ? (
                        <>
                          <span>{t("perMonth", { price: usd(plan.price / plan.months) })}</span>
                          <em>−{saving(plan)}%</em>
                        </>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <p className="fine">{t("fine")}</p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
