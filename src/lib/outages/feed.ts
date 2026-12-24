import { cacheLife } from "next/cache";

import type { Utility } from "@/lib/site";

import { demoFeed } from "./demo";
import { scopeFromSlug } from "./regions";
import { HOUR } from "./timing";
import type { Outage, OutageFeed, OutageKind, OutageSource, RegionId } from "./types";

/**
 * Reads the outage list from the app's server (`GET /v1/outages`).
 *
 * - `OUTAGES_API_ORIGIN`: the server. Default: https://anjatumner.am.
 * - `OUTAGES_SOURCE`: `live` reads the server, `demo` uses example data.
 *   Default: `demo` while developing, `live` in a production build.
 *
 * The site never shows an empty list it cannot stand behind: when the server
 * does not answer with a list, the page says the list is unavailable.
 */

const API_ORIGIN = process.env.OUTAGES_API_ORIGIN ?? "https://anjatumner.am";
const SOURCE =
  process.env.OUTAGES_SOURCE ?? (process.env.NODE_ENV === "production" ? "live" : "demo");

const UTILITIES: Record<string, Utility> = { electricity: "el", water: "wa", gas: "ga" };
const KINDS: ReadonlySet<string> = new Set<OutageKind>(["planned", "emergency"]);
const SOURCES: ReadonlySet<string> = new Set<OutageSource>([
  "enaPlanned",
  "enaEmergency",
  "veoliaJur",
  "gazpromArmenia",
]);

export async function getOutageFeed(): Promise<OutageFeed> {
  "use cache";

  const feed = await load();
  if (feed.status === "ok") {
    // The server reads its sources every ten minutes; a minute here is plenty.
    cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  } else {
    // Ask again soon: the list may be back.
    cacheLife({ stale: 30, revalidate: 15, expire: 300 });
  }
  return feed;
}

async function load(): Promise<OutageFeed> {
  if (SOURCE === "demo") return demoFeed(Date.now());

  try {
    const response = await fetch(`${API_ORIGIN}/v1/outages`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return unavailable();
    return parse(await response.json()) ?? unavailable();
  } catch {
    return unavailable();
  }
}

const unavailable = (): OutageFeed => ({ status: "unavailable", serverTime: Date.now() });

/* ------------------------------------------------------------------ parsing
   The answer comes from another program, so nothing in it is trusted: a list
   that is not a list is "unavailable", a broken item is left out. */

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

function time(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function parse(body: unknown): OutageFeed | null {
  if (!isObject(body) || !Array.isArray(body.items)) return null;

  const freshAt: Partial<Record<Utility, number>> = {};
  if (isObject(body.freshAt)) {
    for (const [name, value] of Object.entries(body.freshAt)) {
      const utility = UTILITIES[name];
      const read = time(value);
      if (utility && read !== null) freshAt[utility] = read;
    }
  }

  const items = body.items.flatMap((item) => parseItem(item) ?? []);
  items.sort((a, b) => (a.effectiveStart ?? Infinity) - (b.effectiveStart ?? Infinity));
  return {
    status: "ok",
    demo: false,
    serverTime: time(body.serverTime) ?? Date.now(),
    freshAt,
    items,
  };
}

/**
 * When an outage leaves the list, for a server that does not say: the app's
 * rule. An open end counts as 12 hours; a late repair stays 6 hours more.
 */
function shownUntil(kind: OutageKind, start: number | null, end: number | null): number | null {
  if (end === null) return start === null ? null : start + 12 * HOUR;
  return kind === "emergency" ? end + 6 * HOUR : end;
}

function parseItem(item: unknown): Outage | null {
  if (!isObject(item)) return null;

  const id = text(item.id);
  const utility = UTILITIES[String(item.utility)];
  const addresses = text(item.addresses);
  if (!id || !utility || !addresses) return null;
  if (!KINDS.has(String(item.kind)) || !SOURCES.has(String(item.source))) return null;

  const sourceUrl = text(item.sourceUrl) ?? "";
  const scope = scopeFromSlug(text(item.regionId) ?? undefined);
  const entries = Array.isArray(item.addressEntries)
    ? item.addressEntries.flatMap((entry) => text(entry) ?? [])
    : [];
  const kind = item.kind as OutageKind;
  const startsAt = time(item.startsAt);
  const endsAt = time(item.endsAt);
  const effectiveStart = time(item.effectiveStart) ?? startsAt ?? time(item.publishedAt);

  return {
    id,
    utility,
    kind,
    source: item.source as OutageSource,
    regionId: scope === "yerevan" ? null : (scope as RegionId | null),
    region: text(item.region),
    title: text(item.title),
    addresses,
    addressEntries: entries.length > 0 ? entries : [addresses],
    startsAt,
    endsAt,
    effectiveStart,
    shownUntil: time(item.shownUntil) ?? shownUntil(kind, effectiveStart, endsAt),
    affectedCount: typeof item.affectedCount === "number" ? item.affectedCount : null,
    // Only web links are ever turned into a link on the page.
    sourceUrl: /^https?:\/\//.test(sourceUrl) ? sourceUrl : "",
  };
}
