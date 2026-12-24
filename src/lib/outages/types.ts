import type { Utility } from "@/lib/site";

/**
 * The outage list as the website uses it. The server sends ISO dates and the
 * utilities' long names; `feed.ts` turns them into what is below, so the rest
 * of the code works with numbers and the site's own short names.
 */

/** Yerevan's twelve districts, in the app's order. */
export const DISTRICTS = [
  "kentron",
  "arabkir",
  "ajapnyak",
  "avan",
  "davtashen",
  "erebuni",
  "kanaker_zeytun",
  "malatia_sebastia",
  "nork_marash",
  "nor_nork",
  "nubarashen",
  "shengavit",
] as const;

/** Armenia's ten provinces. */
export const PROVINCES = [
  "aragatsotn",
  "ararat",
  "armavir",
  "gegharkunik",
  "kotayk",
  "lori",
  "shirak",
  "syunik",
  "tavush",
  "vayots_dzor",
] as const;

export type District = (typeof DISTRICTS)[number];
export type Province = (typeof PROVINCES)[number];

/** One of the 22 places an outage belongs to. The ids are the app's. */
export type RegionId = District | Province;

/** What the map and the list can be narrowed to: a place, or all of Yerevan. */
export type Scope = RegionId | "yerevan";

export type OutageKind = "planned" | "emergency";
export type OutageSource = "enaPlanned" | "enaEmergency" | "veoliaJur" | "gazpromArmenia";

/** Times are milliseconds since 1970 (UTC), or null when the notice gives none. */
export type Outage = {
  id: string;
  utility: Utility;
  kind: OutageKind;
  source: OutageSource;
  regionId: RegionId | null;
  /** The region as the company wrote it, in Armenian. */
  region: string | null;
  title: string | null;
  /** Streets and houses in Armenian, exactly as published. Never translated. */
  addresses: string;
  /** The same text, one entry per street. */
  addressEntries: string[];
  startsAt: number | null;
  endsAt: number | null;
  /** The start, or the time of publication when the notice has no start. */
  effectiveStart: number | null;
  /** When the outage leaves the list. */
  shownUntil: number | null;
  affectedCount: number | null;
  sourceUrl: string;
};

export type OutageFeed =
  | {
      status: "ok";
      /** Example data, shown while the real list is not connected. */
      demo: boolean;
      serverTime: number;
      /** When each utility's source was last read. Missing: never read. */
      freshAt: Partial<Record<Utility, number>>;
      items: Outage[];
    }
  | { status: "unavailable"; serverTime: number };

export type LoadedFeed = Extract<OutageFeed, { status: "ok" }>;

/** Where an outage is in time. `ended` outages are never shown. */
export type Timing = "upcoming" | "live" | "overdue" | "ended";

export type View = "now" | "planned";
