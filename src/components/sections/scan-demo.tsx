"use client";

import { useMessages, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { Icon } from "@/components/icon";
import { useRevealed } from "@/components/reveal";
import { usePrefersReducedMotion } from "@/hooks/use-browser-state";
import { MATCHED_ADDRESS_INDEX } from "@/lib/site";
import { cn } from "@/lib/utils";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Scan = {
  /** How many addresses have been checked so far. */
  checked: number;
  /** The address being looked at right now. */
  checking: number | null;
  /** Fade the addresses that are not ours. */
  dimMisses: boolean;
  /** The match has been found and its card is shown. */
  found: boolean;
};

/**
 * "We check your own building": a notice with a list of addresses. When it
 * scrolls into view the app goes through the list and stops at yours.
 *
 * The server renders the finished state, so without JavaScript (or with
 * reduced motion) the visitor simply sees the result.
 */
export function ScanDemo() {
  const t = useTranslations("Exact");
  const phone = useTranslations("Phone");
  const status = useTranslations("Status");
  const { addresses } = useMessages().Exact;
  const total = addresses.length;

  const ref = useRef<HTMLDivElement>(null);
  const revealed = useRevealed(ref);
  const reducedMotion = usePrefersReducedMotion();
  const [scan, setScan] = useState<Scan>({
    checked: total,
    checking: null,
    dimMisses: false,
    found: true,
  });

  useEffect(() => {
    const element = ref.current;
    if (!element || reducedMotion) return;

    let running = false;
    let armed = true; // one run per visit to the section
    let cancelled = false;
    const update = (next: Partial<Scan>) => {
      if (!cancelled) setScan((current) => ({ ...current, ...next }));
    };
    const reset = () => update({ checked: 0, checking: null, dimMisses: true, found: false });

    const run = async () => {
      running = true;
      reset();
      await wait(450);
      for (let i = 0; i < total && !cancelled; i++) {
        update({ checking: i });
        await wait(i === MATCHED_ADDRESS_INDEX ? 420 : 240);
        update({ checking: null, checked: i + 1 });
      }
      await wait(160);
      update({ found: true });
      running = false;
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.55 && armed) {
          armed = false;
          void run();
        }
        if (entry.intersectionRatio === 0 && !running) {
          armed = true;
          reset();
        }
      },
      { threshold: [0, 0.55] },
    );
    observer.observe(element);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [reducedMotion, total]);

  const progress = (scan.checking !== null ? scan.checking + 1 : scan.checked) / total;

  return (
    <div
      ref={ref}
      data-reveal=""
      aria-hidden="true"
      className={cn("scan", revealed && "in", scan.found && "found")}
    >
      <div className="notice">
        <div className="head">
          <span className="tile">
            <Icon name="bolt" />
          </span>
          <span className="grow">
            <small>{t("kind")}</small>
            <b>{t("place")}</b>
          </span>
          <span className="chip plan">
            <Icon name="cal" />
            {status("planned")}
          </span>
        </div>
        <div className="when">{t("when")}</div>
        <div className="whenl">{t("whenLabel")}</div>

        <div className="status">
          <span className="stk2">
            <span className="a">{t("scanning")}</span>
            <span className="b">
              <Icon name="check" />
              {t("inList")}
            </span>
          </span>
          <span className="barx">
            <i style={{ "--sp": progress } as CSSProperties} />
          </span>
        </div>

        <div className="addrs">
          {addresses.map((address, i) => {
            const ours = i === MATCHED_ADDRESS_INDEX;
            const done = i < scan.checked;
            return (
              <span
                key={address}
                className={cn(
                  i === scan.checking && "chk",
                  done && ours && "hit",
                  done && !ours && scan.dimMisses && "no",
                )}
              >
                <Icon name="home" />
                {address}
              </span>
            );
          })}
        </div>
      </div>

      <div className="match">
        <span className="tile">
          <Icon name="home" />
        </span>
        <span className="grow">
          <b>{phone("home")}</b>
          <span>{phone("address")}</span>
          <em>{t("inList")}</em>
        </span>
      </div>
    </div>
  );
}
