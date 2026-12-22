"use client";

import { AnimatePresence, motion } from "motion/react";
import { useMessages, useTranslations } from "next-intl";
import { useState } from "react";

import { Icon } from "@/components/icon";
import { Reveal } from "@/components/reveal";
import { OUTAGES, UTILITIES, UTILITY_ICON, type OutageWhen, type Utility } from "@/lib/site";
import { cn } from "@/lib/utils";

const WHEN: readonly OutageWhen[] = ["now", "plan"];

const DRAWER = [0.32, 0.72, 0, 1] as const;
const PILL = { type: "spring", duration: 0.4, bounce: 0 } as const;

/**
 * A working copy of the app's outage list with example data: switch between
 * current and planned outages and filter by utility.
 */
export function OutageBoard() {
  const t = useTranslations("List");
  const status = useTranslations("Status");
  const utility = useTranslations("Utility");
  const { rows } = useMessages().List;

  const [when, setWhen] = useState<OutageWhen>("plan");
  const [type, setType] = useState<Utility | "all">("all");

  const outages = OUTAGES.map((outage, id) => ({ id, ...outage, ...rows[id] }));
  const shown = outages.filter(
    (outage) => outage.when === when && (type === "all" || outage.type === type),
  );
  const labels: Record<OutageWhen, string> = { now: status("now"), plan: status("planned") };

  return (
    <Reveal className="board">
      <div className="seg" role="group">
        {WHEN.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={when === value}
            onClick={() => setWhen(value)}
          >
            {when === value ? (
              <motion.span layoutId="seg-pill" className="seg-pill" transition={PILL} />
            ) : null}
            {labels[value]} <b>{outages.filter((outage) => outage.when === value).length}</b>
          </button>
        ))}
      </div>

      <div className="filters">
        <button type="button" aria-pressed={type === "all"} onClick={() => setType("all")}>
          {t("all")}
        </button>
        {UTILITIES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={type === value}
            onClick={() => setType(value)}
          >
            <Icon name={UTILITY_ICON[value]} />
            {utility(value)}
          </button>
        ))}
      </div>

      <div className="outs">
        {/* Rows open one after another and close together, faster than they open. */}
        <AnimatePresence initial={false}>
          {shown.map((outage, i) => (
            <motion.div
              key={outage.id}
              className="out"
              initial={{ height: 0, opacity: 0 }}
              animate={{
                height: "auto",
                opacity: 1,
                transition: {
                  height: { duration: 0.42, ease: DRAWER },
                  opacity: { duration: 0.32, delay: 0.06 + i * 0.04 },
                },
              }}
              exit={{
                height: 0,
                opacity: 0,
                transition: {
                  height: { duration: 0.3, ease: DRAWER },
                  opacity: { duration: 0.16 },
                },
              }}
            >
              <div className="oin">
                <span className={`tile ${outage.type}`}>
                  <Icon name={UTILITY_ICON[outage.type]} />
                </span>
                <b>
                  {utility(outage.type)} · {outage.place}
                </b>
                <span className={`chip ${outage.when}`}>{labels[outage.when]}</span>
                <span className="a">
                  <Icon name="pin" />
                  <span>
                    {outage.time} · {outage.address}
                  </span>
                </span>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        <p className={cn("empty", shown.length === 0 && "show")}>
          <Icon name="check" />
          {t("none")}
        </p>
      </div>

      <p className="eg">{t("example")}</p>
    </Reveal>
  );
}
