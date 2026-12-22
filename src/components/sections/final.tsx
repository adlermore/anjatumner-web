import { useTranslations } from "next-intl";

import { Logo } from "@/components/icon";
import { Reveal } from "@/components/reveal";
import { StoreCta } from "@/components/store-cta";
import { mark } from "@/lib/rich";

/** The closing call to action. */
export function Final() {
  const t = useTranslations("Final");

  return (
    <Reveal as="section" fade={false} pauseOffscreen className="final" data-nav="">
      <i className="grain" aria-hidden="true" />
      <div className="wrap">
        <div className="emblem" aria-hidden="true">
          <i />
          <i />
          <Logo />
        </div>
        <Reveal as="h2" fade={false} className="sh fin">
          {t.rich("title", mark)}
        </Reveal>
        <StoreCta className="center" />
      </div>
    </Reveal>
  );
}
