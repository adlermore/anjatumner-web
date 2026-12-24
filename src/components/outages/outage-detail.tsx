"use client";

import { CopyIcon, ExternalLinkIcon, MapPinnedIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import toast from "react-hot-toast";

import { Icon } from "@/components/icon";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { progressAt, type Shown } from "@/lib/outages/timing";
import { STORE_URL, UTILITY_ICON } from "@/lib/site";

import type { OutageText } from "./use-outage-text";

type OutageDetailProps = {
  /** The outage to show. `null` with `open`: the link names one that is gone. */
  outage: Shown | null;
  open: boolean;
  now: number;
  text: OutageText;
  onClose: () => void;
  /** Closes the page and shows the outage's streets on the map. */
  onShowOnMap: (outage: Shown) => void;
};

/** One outage in full: when, where, every street, and the original notice. */
export function OutageDetail({ outage, open, now, text, onClose, onShowOnMap }: OutageDetailProps) {
  const t = useTranslations("Live");
  const common = useTranslations("Common");

  async function copy(addresses: string) {
    try {
      await navigator.clipboard.writeText(addresses);
      toast.success(t("detail.copied"));
    } catch {
      // No clipboard (an old browser, a blocked permission): the text is on screen.
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        closeLabel={common("close")}
        className="od gap-0 p-0 max-sm:top-auto max-sm:bottom-0 max-sm:max-h-[90dvh] max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none sm:max-w-[34rem]"
      >
        {outage ? (
          <Found outage={outage} now={now} text={text} onCopy={copy} onShowOnMap={onShowOnMap} />
        ) : (
          <div className="od-gone">
            <DialogTitle>{t("detail.gone")}</DialogTitle>
            <DialogDescription>{t("detail.goneText")}</DialogDescription>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Found({
  outage,
  now,
  text,
  onCopy,
  onShowOnMap,
}: {
  outage: Shown;
  now: number;
  text: OutageText;
  onCopy: (addresses: string) => void;
  onShowOnMap: (outage: Shown) => void;
}) {
  const t = useTranslations("Live");
  const progress = outage.timing === "live" ? progressAt(outage, now) : null;
  // A notice that names a town says more than the province's name alone.
  const published = outage.region && outage.region !== text.place(outage) ? outage.region : null;

  return (
    <article className="od-in" data-kind={outage.kind} data-timing={outage.timing}>
      <header className="od-head">
        <span className={`tile ${outage.utility}`}>
          <Icon name={UTILITY_ICON[outage.utility]} />
        </span>
        <div>
          <DialogTitle>{text.title(outage)}</DialogTitle>
          <DialogDescription>
            <KindChip outage={outage} />
            {published ? <span lang="hy">{published}</span> : null}
          </DialogDescription>
        </div>
      </header>

      <section className="od-when">
        <h3>{t("detail.when")}</h3>
        <p>
          <b>{text.span(outage)}</b>
          {text.status(outage) ? <span>{text.status(outage)}</span> : null}
        </p>
        {progress !== null ? (
          <i className="oc-meter" style={{ "--p": progress } as CSSProperties} />
        ) : null}
      </section>

      <section className="od-where">
        <h3>
          {t("detail.addresses")}
          <button type="button" onClick={() => onCopy(outage.addresses)}>
            <CopyIcon aria-hidden="true" />
            {t("detail.copy")}
          </button>
        </h3>
        <ul lang="hy">
          {outage.addressEntries.map((entry, index) => (
            <li key={index}>{entry}</li>
          ))}
        </ul>
        <p className="od-note">{t("detail.sourceNote")}</p>
        {outage.regionId ? (
          <button type="button" className="od-map" onClick={() => onShowOnMap(outage)}>
            <MapPinnedIcon aria-hidden="true" />
            {t("detail.onMap")}
          </button>
        ) : null}
      </section>

      <section className="od-source">
        <h3>{t("detail.source")}</h3>
        <p>
          <b>{t(`sources.${outage.utility}`)}</b>
          {outage.affectedCount ? <span>{t("affects", { n: outage.affectedCount })}</span> : null}
        </p>
        {outage.sourceUrl ? (
          <a href={outage.sourceUrl} target="_blank" rel="noreferrer">
            {t("detail.open")}
            <ExternalLinkIcon aria-hidden="true" />
          </a>
        ) : null}
      </section>

      <a className="od-app" href={STORE_URL}>
        <Icon name="bell" />
        <span>{t("detail.check")}</span>
        <Icon name="chev" />
      </a>
    </article>
  );
}

/** What kind of outage it is, in words and with a sign: never by colour alone. */
export function KindChip({ outage }: { outage: Shown }) {
  const t = useTranslations("Live");

  if (outage.timing === "overdue") {
    return (
      <span className="chip ok">
        <Icon name="clock" />
        {t("timing.overdue")}
      </span>
    );
  }
  return outage.kind === "emergency" ? (
    <span className="chip now">
      <Icon name="warn" />
      {t("kind.emergency")}
    </span>
  ) : (
    <span className="chip plan">
      <Icon name="cal" />
      {t("kind.planned")}
    </span>
  );
}
