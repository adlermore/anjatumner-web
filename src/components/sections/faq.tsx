import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Reveal } from "@/components/reveal";
import { SectionHeading } from "@/components/section-heading";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { SUPPORT_EMAIL } from "@/lib/site";

import { SupportDialog } from "./support-dialog";

export const FAQ_IDS = ["alerts", "cancel", "data", "wrong"] as const;

const email = {
  email: (chunks: ReactNode) => <a href={`mailto:${SUPPORT_EMAIL}`}>{chunks}</a>,
};

export function Faq() {
  const t = useTranslations("Faq");

  return (
    <section className="sec" id="faq" data-nav="faq">
      <div className="wrap split start">
        <SectionHeading className="pin" big={t("big")} line={t("line")} />

        <Reveal>
          <Accordion multiple>
            {FAQ_IDS.map((id) => (
              <AccordionItem key={id} value={id}>
                <AccordionTrigger>{t(`items.${id}.q`)}</AccordionTrigger>
                <AccordionContent>
                  <p>{t.rich(`items.${id}.a`, email)}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

          <div className="faq-more">
            <span>{t("ask")}</span>
            <SupportDialog />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
