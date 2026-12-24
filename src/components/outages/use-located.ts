"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";

import {
  locate,
  readStreetIndex,
  type LocatedOutage,
  type RawStreetIndex,
  type StreetIndex,
} from "@/lib/outages/streets";
import type { Outage, RegionId } from "@/lib/outages/types";

/* ------------------------------------------------------------ the indexes
   One file of streets and houses per place (`public/map/streets/`). A file is
   fetched the first time its place is opened and kept for the visit. */

const indexes = new Map<RegionId, StreetIndex | null>();
const asked = new Map<RegionId, Promise<void>>();
const listeners = new Set<() => void>();
let version = 0;

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

function load(id: RegionId): Promise<void> {
  let asking = asked.get(id);
  if (!asking) {
    asking = fetchIndex(id);
    asked.set(id, asking);
  }
  return asking;
}

async function fetchIndex(id: RegionId) {
  try {
    const response = await fetch(`/map/streets/${id}.json`);
    if (!response.ok) throw new Error(String(response.status));
    indexes.set(id, readStreetIndex((await response.json()) as RawStreetIndex));
  } catch {
    // Without the file the place has no streets to show; the list still has them.
    indexes.set(id, null);
  }
  version += 1;
  listeners.forEach((listener) => listener());
}

/* ------------------------------------------------------------ the answers
   The list is read again every few seconds; a notice is only looked up once. */

const answers = new Map<string, LocatedOutage>();

function located(outage: Outage, index: StreetIndex): LocatedOutage {
  const key = `${outage.id}\n${outage.region}\n${outage.addresses}`;
  let answer = answers.get(key);
  if (!answer) {
    if (answers.size > 3000) answers.clear();
    answer = locate(outage, index);
    answers.set(key, answer);
  }
  return answer;
}

/** Where one outage is on the street map, or `null` when the map cannot say. */
export async function whereIs(outage: Outage): Promise<LocatedOutage | null> {
  if (!outage.regionId) return null;
  await load(outage.regionId);
  const index = indexes.get(outage.regionId);
  const answer = index ? located(outage, index) : null;
  return answer?.at ? answer : null;
}

export type Located = {
  /** Where each outage is, for the outages of the places that are loaded. */
  found: ReadonlyMap<string, LocatedOutage>;
  /** Some of the places asked for are still being fetched. */
  loading: boolean;
};

const NOTHING: Located = { found: new Map(), loading: false };

/**
 * Where the outages of `places` are on the street map: their streets, houses
 * and a point to show them at. An outage that is missing from the answer could
 * not be found on the map and is in the list only.
 */
export function useLocated(outages: readonly Outage[], places: readonly RegionId[]): Located {
  const key = places.join(",");
  const loaded = useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );

  useEffect(() => {
    if (key) for (const id of key.split(",")) void load(id as RegionId);
  }, [key]);

  return useMemo(() => {
    if (!key) return NOTHING;
    const wanted = new Set(key.split(","));
    const found = new Map<string, LocatedOutage>();
    for (const outage of outages) {
      if (!outage.regionId || !wanted.has(outage.regionId)) continue;
      const index = indexes.get(outage.regionId);
      if (!index) continue;
      const answer = located(outage, index);
      if (answer.at) found.set(outage.id, answer);
    }
    return { found, loading: [...wanted].some((id) => !indexes.has(id as RegionId)) };
    // `loaded` is how the hook hears that a file has arrived.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outages, key, loaded]);
}
