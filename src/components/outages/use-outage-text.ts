"use client";

import { useLocale, useTranslations } from "next-intl";

import { capitalize, clock, dateText, weekdayText } from "@/lib/outages/format";
import { regionKey } from "@/lib/outages/regions";
import {
  dayOf,
  dayStart,
  HOUR,
  hoursAndMinutes,
  PLANNED_DAYS,
  type Shown,
} from "@/lib/outages/timing";
import type { Outage, Scope } from "@/lib/outages/types";

/** The words an outage is described with, at the moment `now`. */
export function useOutageText(now: number) {
  const t = useTranslations("Live");
  const regions = useTranslations("Regions");
  const utilities = useTranslations("Utility");
  const locale = useLocale();
  const today = dayOf(now);

  /** "1 h 20 min". */
  function duration(span: number): string {
    const { hours, minutes } = hoursAndMinutes(span);
    if (hours === 0) return t("time.minutes", { n: minutes });
    const whole = t("time.hours", { n: hours });
    return minutes === 0 ? whole : `${whole} ${t("time.minutes", { n: minutes })}`;
  }

  /** "Today", "Tomorrow" or "Saturday, 26 December". */
  function dayName(time: number): string {
    const ahead = dayOf(time) - today;
    if (ahead === 0) return t("days.today");
    if (ahead === 1) return t("days.tomorrow");
    return `${capitalize(weekdayText(locale, time))}, ${dateText(locale, time)}`;
  }

  /** The heading of a day in the planned list, `ahead` days from today. */
  function dayHeading(ahead: number): string {
    if (ahead > PLANNED_DAYS) return t("days.later");
    const noon = dayStart(today + ahead) + 12 * HOUR;
    return ahead <= 1 ? `${dayName(noon)} · ${dateText(locale, noon)}` : dayName(noon);
  }

  /** An hour, with its date when that is not today. */
  const moment = (time: number): string =>
    dayOf(time) === today ? clock(time) : `${dateText(locale, time)}, ${clock(time)}`;

  const placeName = (scope: Scope): string => regions(regionKey(scope));

  /** The place in the reader's language, or as the notice names it. */
  const place = (outage: Outage): string =>
    outage.regionId ? placeName(outage.regionId) : (outage.region ?? "");

  /** "Electricity · Arabkir". */
  function title(outage: Outage): string {
    const where = place(outage);
    return where ? `${utilities(outage.utility)} · ${where}` : utilities(outage.utility);
  }

  /** How the outage stands right now: "1 h 20 min left". Empty when there is nothing to add. */
  function status(outage: Shown): string {
    const { effectiveStart: start, endsAt: end } = outage;

    if (outage.timing === "overdue") {
      return end === null ? "" : t("time.overdueSince", { time: moment(end) });
    }
    if (outage.timing === "upcoming") {
      const soon = start !== null && dayOf(start) === today;
      return soon ? t("time.startsIn", { duration: duration(start - now) }) : "";
    }
    return end === null ? t("time.untilRepair") : t("time.left", { duration: duration(end - now) });
  }

  /** One line for a card: the hours that matter, then how it stands. */
  function when(outage: Shown): string {
    const { effectiveStart: start, endsAt: end } = outage;
    if (outage.timing === "overdue") return status(outage);

    let hours = "";
    if (outage.timing === "upcoming" && start !== null) {
      hours =
        end === null ? t("time.since", { time: clock(start) }) : `${clock(start)} – ${clock(end)}`;
    } else if (end !== null) {
      hours = t("time.until", { time: moment(end) });
    } else if (start !== null) {
      hours = t("time.since", { time: moment(start) });
    }
    return [hours, status(outage)].filter(Boolean).join(" · ");
  }

  /** The whole stretch, for the details: "Tomorrow · 10:00 – 12:00". */
  function span(outage: Outage): string {
    const { effectiveStart: start, endsAt: end } = outage;
    if (start === null)
      return end === null ? t("time.untilRepair") : t("time.until", { time: moment(end) });
    if (end === null) return `${dayName(start)} · ${t("time.since", { time: clock(start) })}`;
    if (dayOf(start) === dayOf(end)) return `${dayName(start)} · ${clock(start)} – ${clock(end)}`;
    return `${dayName(start)}, ${clock(start)} – ${dayName(end)}, ${clock(end)}`;
  }

  return {
    country: regions("armenia"),
    duration,
    dayHeading,
    placeName,
    place,
    title,
    when,
    status,
    span,
  };
}

export type OutageText = ReturnType<typeof useOutageText>;
