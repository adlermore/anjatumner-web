import { useTranslations } from "next-intl";

import { SectionHeading } from "@/components/section-heading";
import { mark } from "@/lib/rich";

import { Timeline } from "./timeline";

/** The dark slab in the middle of the page: three alerts for one outage. */
export function Alerts() {
  const t = useTranslations("Alerts");

  return (
    <section className="sec night" id="alerts" data-nav="alerts">
      <div className="night-bg" aria-hidden="true">
        <i className="grain" />
      </div>
      <div className="wrap">
        <SectionHeading big={t("big")} line={t.rich("line", mark)} intro={t("intro")} />
        <Timeline />
      </div>
    </section>
  );
}
