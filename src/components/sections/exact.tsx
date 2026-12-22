import { useMessages, useTranslations } from "next-intl";

import { Icon } from "@/components/icon";
import { Reveal } from "@/components/reveal";
import { SectionHeading } from "@/components/section-heading";
import { mark } from "@/lib/rich";

import { ScanDemo } from "./scan-demo";

/** The app matches every notice against the visitor's exact address. */
export function Exact() {
  const t = useTranslations("Exact");
  const { ticks } = useMessages().Exact;

  return (
    <section className="sec band" id="exact" data-nav="features">
      <div className="wrap split">
        <div>
          <SectionHeading big={t("big")} line={t.rich("line", mark)} intro={t("intro")} />
          <Reveal as="ul" className="ticks">
            {ticks.map((tick) => (
              <li key={tick}>
                <Icon name="check" />
                <span>{tick}</span>
              </li>
            ))}
          </Reveal>
        </div>
        <ScanDemo />
      </div>
    </section>
  );
}
