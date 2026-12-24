import type { Outage, Timing } from "./types";

/**
 * Where an outage is in time. The rules are the app's
 * (`lib/core/models/outage_model.dart`), so the website and the phone agree.
 * Every day and hour is Armenia's: UTC+4, no daylight saving.
 */

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
const YEREVAN_OFFSET = 4 * HOUR;

/** How many days ahead the planned list reaches, like the app's. */
export const PLANNED_DAYS = 7;

/** A utility whose source was read longer ago than this may be out of date. */
export const STALE_AFTER = 45 * MINUTE;

/** The number of the Yerevan calendar day that `time` falls on. */
export const dayOf = (time: number): number => Math.floor((time + YEREVAN_OFFSET) / DAY);

/** Midnight in Yerevan at the start of day number `day`. */
export const dayStart = (day: number): number => day * DAY - YEREVAN_OFFSET;

export function timingAt(outage: Outage, now: number): Timing {
  const { effectiveStart, shownUntil, endsAt, kind } = outage;
  if (effectiveStart !== null && now < effectiveStart) return "upcoming";
  if (shownUntil !== null && now >= shownUntil) return "ended";
  // A repair that runs past its estimate: should be back, not known to be.
  if (kind === "emergency" && endsAt !== null && now >= endsAt) return "overdue";
  return "live";
}

/** How far a running outage has got, 0 to 1, when both its ends are known. */
export function progressAt(outage: Outage, now: number): number | null {
  const { effectiveStart: start, endsAt: end } = outage;
  if (start === null || end === null || end <= start) return null;
  return Math.min(1, Math.max(0, (now - start) / (end - start)));
}

export type Shown = Outage & { timing: Exclude<Timing, "ended"> };

/** The outages that are not over at `now`, each with its place in time. */
export function shownAt(items: readonly Outage[], now: number): Shown[] {
  const shown: Shown[] = [];
  for (const outage of items) {
    const timing = timingAt(outage, now);
    if (timing !== "ended") shown.push({ ...outage, timing });
  }
  return shown;
}

/** "Now" holds what is off or should be back; "planned" what has not started. */
export const isNow = (outage: Shown): boolean => outage.timing !== "upcoming";

/**
 * How many days from today a planned outage starts: 0 today, 1 tomorrow.
 * Outages further than the planned list reaches share `PLANNED_DAYS + 1`.
 */
export function daysAhead(outage: Shown, now: number): number {
  const ahead = dayOf(outage.effectiveStart ?? now) - dayOf(now);
  return Math.min(Math.max(ahead, 0), PLANNED_DAYS + 1);
}

/** Whole hours and minutes in a stretch of time, rounded up to the minute. */
export function hoursAndMinutes(duration: number): { hours: number; minutes: number } {
  const total = Math.max(1, Math.ceil(duration / MINUTE));
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}
