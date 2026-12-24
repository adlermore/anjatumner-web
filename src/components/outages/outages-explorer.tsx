"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";

import { Icon } from "@/components/icon";
import { Header } from "@/components/site/header";
import { usePageVisible } from "@/hooks/use-browser-state";
import { clock, outagesPath, outagesRoute, scopeFromPath, shortDay } from "@/lib/outages/format";
import { inScope, isDistrict } from "@/lib/outages/regions";
import { containsSkeletons, skeletons } from "@/lib/outages/search";
import {
  dayOf,
  dayStart,
  daysAhead,
  HOUR,
  isNow,
  MINUTE,
  PLANNED_DAYS,
  progressAt,
  shownAt,
  STALE_AFTER,
  type Shown,
} from "@/lib/outages/timing";
import type { Outage, OutageFeed, Scope, View } from "@/lib/outages/types";
import { mark } from "@/lib/rich";
import { APP_NAME, UTILITIES, UTILITY_ICON, type Utility } from "@/lib/site";
import { cn } from "@/lib/utils";

import { ArmeniaMap } from "./armenia-map";
import type { Tallies } from "./counts";
import { KindChip, OutageDetail } from "./outage-detail";
import { PlacePicker } from "./place-picker";
import type { MapOutage } from "./street-map";
import { useLocated, whereIs } from "./use-located";
import { useOutageText, type OutageText } from "./use-outage-text";

type Filter = Utility | "all";

/** How often an open page asks for a newer list. */
const REFRESH_EVERY = 2 * MINUTE;
/** How precisely the page follows the clock. */
const TICK = 30_000;

const PILL = { type: "spring", duration: 0.4, bounce: 0 } as const;
const NO_OUTAGES: Outage[] = [];

/* ------------------------------------------------------------ the address
   The chosen place, list and outage live in the address bar, so a page can be
   shared and the Back button works. Changing them is not a navigation: the
   page stays, only the address and what is shown change. */

const addressListeners = new Set<() => void>();

function subscribeToAddress(onChange: () => void) {
  addressListeners.add(onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    addressListeners.delete(onChange);
    window.removeEventListener("popstate", onChange);
  };
}

const readAddress = () => window.location.pathname + window.location.search;

function writeAddress(address: string, how: "push" | "replace") {
  if (address === readAddress()) return;
  if (how === "push") window.history.pushState(null, "", address);
  else window.history.replaceState(null, "", address);
  addressListeners.forEach((listener) => listener());
}

/* -------------------------------------------------------------- the clock */

function subscribeToClock(onChange: () => void) {
  const timer = setInterval(onChange, 5000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

const readClock = () => Math.floor(Date.now() / TICK) * TICK;

/* ------------------------------------------------------------------- page */

type OutagesExplorerProps = {
  feed: OutageFeed;
  /** The place this page was opened for; `null` is all of Armenia. */
  scope: Scope | null;
  /** What follows the list on the page. */
  children?: ReactNode;
};

/**
 * The live outage page: the map, the list and everything that filters them.
 * The server sends the list it has; from then on the page keeps itself fresh.
 */
export function OutagesExplorer({
  feed: firstFeed,
  scope: firstScope,
  children,
}: OutagesExplorerProps) {
  const t = useTranslations("Live");
  const utilities = useTranslations("Utility");
  const locale = useLocale();

  const [feed, setFeed] = useState(firstFeed);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [day, setDay] = useState<number | null>(null);
  const [hot, setHot] = useState<Scope | null>(null);
  /** The outage under the pointer, in the list or on the street map. */
  const [hotOutage, setHotOutage] = useState<string | null>(null);
  /** The outage the street map was asked to show closely, and the place it was asked in. */
  const [focusAt, setFocusAt] = useState<{ id: string; scope: Scope | null } | null>(null);

  // Until the browser takes over, the page shows the moment the server saw.
  const now = useSyncExternalStore(subscribeToClock, readClock, () => firstFeed.serverTime);
  const text = useOutageText(now);

  /* ---- what the address says */
  const address = useSyncExternalStore(subscribeToAddress, readAddress, () =>
    outagesPath(locale, firstScope),
  );
  const { scope, view, utility, openId } = useMemo(() => {
    const [pathname, search = ""] = address.split("?");
    const params = new URLSearchParams(search);
    const chosen = params.get("u") as Utility;
    return {
      scope: scopeFromPath(pathname),
      view: (params.get("v") === "planned" ? "planned" : "now") as View,
      utility: (UTILITIES.includes(chosen) ? chosen : "all") as Filter,
      openId: params.get("o"),
    };
  }, [address]);

  const go = useCallback(
    (
      next: { scope?: Scope | null; view?: View; utility?: Filter; open?: string | null },
      how: "push" | "replace" = "replace",
    ) => {
      const to = { scope, view, utility, open: null, ...next };
      const params = new URLSearchParams();
      if (to.view !== "now") params.set("v", to.view);
      if (to.utility !== "all") params.set("u", to.utility);
      if (to.open) params.set("o", to.open);
      const search = params.toString();
      writeAddress(outagesPath(locale, to.scope) + (search ? `?${search}` : ""), how);
    },
    [locale, scope, view, utility],
  );

  const selectScope = (next: Scope | null) => {
    setFocusAt(null);
    go({ scope: next }, "push");
  };

  const mapCard = useRef<HTMLElement>(null);
  const list = useRef<HTMLElement>(null);
  const scrollToList = () => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
  };
  // A big number is a way into the list: show it when it is below the screen.
  const showList = (next: View) => {
    selectView(next);
    const top = list.current?.getBoundingClientRect().top ?? 0;
    if (top > window.innerHeight * 0.6) scrollToList();
  };
  const selectView = (next: View) => {
    setDay(null);
    go({ view: next });
  };

  // Closing with the Back button should work, so opening adds a step to go back over.
  const steppedIn = useRef(false);
  const openOutage = (id: string) => {
    steppedIn.current = true;
    go({ open: id }, "push");
  };
  const closeOutage = () => {
    if (steppedIn.current) {
      steppedIn.current = false;
      window.history.back();
    } else {
      go({ open: null });
    }
  };

  /* ---- the tab's title follows the place */
  const title = scope ? t("meta.placeTitle", { place: text.placeName(scope) }) : t("meta.title");
  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
  }, [title]);

  /* ---- keeping the list fresh */
  const visible = usePageVisible();
  const pulledAt = useRef(firstFeed.serverTime);

  const pull = useCallback(async () => {
    pulledAt.current = Date.now();
    try {
      const response = await fetch("/api/outages", { cache: "no-store" });
      if (response.ok) setFeed((await response.json()) as OutageFeed);
    } catch {
      // Offline or a hiccup: what is on screen stays, the next try comes soon.
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    const pullIfOld = () => {
      if (Date.now() - pulledAt.current > 90_000) void pull();
    };
    pullIfOld();
    const timer = setInterval(pullIfOld, REFRESH_EVERY);
    window.addEventListener("online", pullIfOld);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", pullIfOld);
    };
  }, [visible, pull]);

  async function retry() {
    setLoading(true);
    await pull();
    setLoading(false);
  }

  /* ---- what to show */
  const loaded = feed.status === "ok";
  const items = loaded ? feed.items : NO_OUTAGES;
  const shown = useMemo(() => shownAt(items, now), [items, now]);

  // Search reads the place in the reader's language, the notice's own words and the streets.
  const { placeName } = text;
  const haystacks = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const outage of items) {
      const place = outage.regionId ? placeName(outage.regionId) : "";
      map.set(outage.id, skeletons(`${place} ${outage.region ?? ""} ${outage.addresses}`));
    }
    return map;
    // Place names only change with the language, and that reloads the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, locale]);

  const model = useMemo(() => {
    const needle = skeletons(query);
    const searching = query.trim() !== "";
    const matches = (outage: Shown) =>
      !searching || containsSkeletons(haystacks.get(outage.id) ?? [], needle);
    const inView = (outage: Shown) =>
      view === "now"
        ? isNow(outage)
        : !isNow(outage) && (day === null || daysAhead(outage, now) === day);

    const here = shown.filter((outage) => inScope(outage.regionId, scope));
    const found = here.filter(matches);
    const ofUtility = found.filter((outage) => utility === "all" || outage.utility === utility);

    // The map counts what the list would hold for each place.
    const tallies: Tallies = {};
    let unplaced = 0;
    for (const outage of shown) {
      if (!matches(outage) || !inView(outage)) continue;
      if (utility !== "all" && outage.utility !== utility) continue;
      if (!outage.regionId) {
        unplaced += 1;
        continue;
      }
      const places: Scope[] = isDistrict(outage.regionId)
        ? [outage.regionId, "yerevan"]
        : [outage.regionId];
      for (const place of places) {
        const tally = (tallies[place] ??= { emergency: 0, planned: 0, el: 0, wa: 0, ga: 0 });
        tally[outage.kind] += 1;
        tally[outage.utility] += 1;
      }
    }

    const upcoming = ofUtility.filter((outage) => !isNow(outage));
    const days = [...new Set(upcoming.map((outage) => daysAhead(outage, now)))].sort(
      (a, b) => a - b,
    );

    return {
      // The three big numbers: the place as a whole, whatever is filtered.
      stats: {
        emergency: here.filter((outage) => isNow(outage) && outage.kind === "emergency").length,
        working: here.filter((outage) => isNow(outage) && outage.kind === "planned").length,
        planned: here.filter((outage) => !isNow(outage)).length,
      },
      counts: {
        now: ofUtility.filter(isNow).length,
        planned: upcoming.length,
        all: found.filter(inView).length,
        el: found.filter((outage) => inView(outage) && outage.utility === "el").length,
        wa: found.filter((outage) => inView(outage) && outage.utility === "wa").length,
        ga: found.filter((outage) => inView(outage) && outage.utility === "ga").length,
      },
      days,
      list: ofUtility.filter(inView),
      tallies,
      unplaced,
    };
  }, [shown, haystacks, query, view, day, utility, scope, now]);

  const groups = useMemo(() => {
    const { list } = model;
    const start = (outage: Shown) => outage.effectiveStart ?? 0;
    const end = (outage: Shown) => outage.endsAt ?? Infinity;

    if (view === "now") {
      const live = list.filter((outage) => outage.timing === "live");
      return [
        {
          key: "emergency",
          tone: "red",
          title: t("groups.emergency"),
          // The newest emergency first: it is the one people have not heard of.
          items: live
            .filter((outage) => outage.kind === "emergency")
            .sort((a, b) => start(b) - start(a)),
        },
        {
          key: "working",
          tone: "amber",
          title: t("groups.working"),
          items: live.filter((outage) => outage.kind === "planned").sort((a, b) => end(a) - end(b)),
        },
        {
          key: "overdue",
          tone: "calm",
          title: t("groups.overdue"),
          items: list
            .filter((outage) => outage.timing === "overdue")
            .sort((a, b) => end(b) - end(a)),
        },
      ].filter((group) => group.items.length > 0);
    }

    const byDay = new Map<number, Shown[]>();
    for (const outage of list) {
      const ahead = daysAhead(outage, now);
      byDay.set(ahead, [...(byDay.get(ahead) ?? []), outage]);
    }
    return [...byDay.entries()]
      .sort(([a], [b]) => a - b)
      .map(([ahead, dayItems]) => ({
        key: `day-${ahead}`,
        tone: "amber",
        title: text.dayHeading(ahead),
        items: dayItems.sort((a, b) => start(a) - start(b)),
      }));
    // `text` changes with `now`, which is already listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, view, now, t]);

  /* ---- the street map: where the outages of the open place are */
  const openPlaces = useMemo(() => {
    if (scope === null) return [];
    const ids = shown.flatMap((outage) =>
      outage.regionId && inScope(outage.regionId, scope) ? [outage.regionId] : [],
    );
    return [...new Set(ids)].sort();
  }, [shown, scope]);
  const located = useLocated(shown, openPlaces);

  const marks = useMemo<MapOutage[]>(
    () =>
      model.list.flatMap((outage) => {
        const where = located.found.get(outage.id);
        if (!where) return [];
        return [
          {
            id: outage.id,
            tone: outage.kind === "emergency" ? "red" : "amber",
            utility: outage.utility,
            title: text.title(outage),
            when: text.when(outage),
            where,
          },
        ];
      }),
    // `text` changes with `now`, which is already listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [model.list, located.found, now],
  );
  // Focus holds only while its outage is in the list of the place it was set in.
  const focus =
    focusAt && focusAt.scope === scope && marks.some((mark) => mark.id === focusAt.id)
      ? focusAt.id
      : null;

  /** From an outage's page to its streets on the map. */
  async function showOnMap(outage: Shown) {
    if (!outage.regionId) return;
    const target = scope !== null && inScope(outage.regionId, scope) ? scope : outage.regionId;
    // The outage must be in the list the map shows, so the filters step aside for it.
    setQuery("");
    setDay(null);
    steppedIn.current = false;
    go(
      {
        scope: target,
        view: isNow(outage) ? "now" : "planned",
        utility: utility === "all" || utility === outage.utility ? utility : "all",
        open: null,
      },
      "replace",
    );
    // Below a list on one column, the map is off screen.
    const card = mapCard.current?.getBoundingClientRect();
    if (card && (card.top < 0 || card.bottom > window.innerHeight)) {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      mapCard.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    }

    if (await whereIs(outage)) setFocusAt({ id: outage.id, scope: target });
    else toast(t("map.notOnMap", { place: text.placeName(outage.regionId) }));
  }

  const opened = openId ? (shown.find((outage) => outage.id === openId) ?? null) : null;
  const filtered = query.trim() !== "" || utility !== "all" || day !== null || scope !== null;
  const stale = loaded ? UTILITIES.filter((id) => now - (feed.freshAt[id] ?? 0) > STALE_AFTER) : [];

  const dayName = (ahead: number) => {
    if (ahead === 0) return t("days.today");
    if (ahead === 1) return t("days.tomorrow");
    if (ahead > PLANNED_DAYS) return t("days.later");
    return shortDay(locale, dayStart(dayOf(now) + ahead) + 12 * HOUR);
  };
  // The map counts what the list holds, so it says which list that is.
  const caption = [
    view === "now"
      ? t("view.now")
      : `${t("view.planned")} · ${day === null ? t("map.week") : dayName(day)}`,
    utility === "all" ? null : utilities(utility),
  ]
    .filter(Boolean)
    .join(" · ");
  const summary = {
    place: scope ? text.placeName(scope) : t("scope.all"),
    // Without a list there is nothing to count, and "0 outages" would be a lie.
    count: loaded ? t("count", { n: model.list.length }) : t("unavailable.title"),
  };

  function reset() {
    setQuery("");
    setDay(null);
    go({ scope: null, utility: "all" }, scope ? "push" : "replace");
  }

  return (
    <>
      <Header path={outagesRoute(scope)} wide />

      <main id="main" className="ox">
        <div className="wrap ox-grid">
          <div className="ox-band" aria-hidden="true">
            <i className="g-base" />
            <i className="grain" />
          </div>

          <header className="ox-head">
            {loaded && feed.demo ? (
              <p className="eyebrow is-sample">
                <i />
                {t("demo")}
              </p>
            ) : (
              <p className="eyebrow" suppressHydrationWarning>
                <i />
                {loaded
                  ? `${t("updated", { time: clock(feed.serverTime) })} · ${t("yerevanTime")}`
                  : t("yerevanTime")}
              </p>
            )}
            <h1 className="ox-title">
              {scope
                ? t.rich("placeLine", { ...mark, place: text.placeName(scope) })
                : t.rich("line", mark)}
            </h1>
            <p className="ox-intro">{t("intro")}</p>

            <div className="ox-stats">
              <Stat
                tone="red"
                value={loaded ? model.stats.emergency : null}
                label={t("stats.emergency")}
                note={t("stats.now")}
                onClick={() => showList("now")}
              />
              <Stat
                tone="amber"
                value={loaded ? model.stats.working : null}
                label={t("stats.working")}
                note={t("stats.now")}
                onClick={() => showList("now")}
              />
              <Stat
                tone="plain"
                value={loaded ? model.stats.planned : null}
                label={t("stats.planned")}
                note={t("stats.ahead")}
                onClick={() => showList("planned")}
              />
            </div>
          </header>

          <aside className="ox-map" ref={mapCard}>
            <ArmeniaMap
              scope={scope}
              tallies={model.tallies}
              hot={hot}
              outages={marks}
              listed={model.list.length}
              litOutage={hotOutage}
              focus={focus}
              onLitOutage={setHotOutage}
              onFocus={(id) => setFocusAt(id === null ? null : { id, scope })}
              onOpen={openOutage}
              caption={caption}
              summary={summary}
              unavailable={!loaded}
              unplaced={model.unplaced}
              hrefFor={(next) => outagesPath(locale, next)}
              onSelect={selectScope}
              onShowList={scrollToList}
            />
          </aside>

          <section ref={list} className="ox-body" aria-label={t("view.label")}>
            <div className="ox-bar">
              <div className="seg" role="group" aria-label={t("view.label")}>
                {(["now", "planned"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={view === value}
                    onClick={() => selectView(value)}
                  >
                    {view === value ? (
                      <motion.span layoutId="seg-pill" className="seg-pill" transition={PILL} />
                    ) : null}
                    {t(`view.${value}`)} {loaded ? <b>{model.counts[value]}</b> : null}
                  </button>
                ))}
              </div>

              <div className="filters" role="group" aria-label={t("utilities")}>
                <button
                  type="button"
                  aria-pressed={utility === "all"}
                  onClick={() => go({ utility: "all" })}
                >
                  {t("all")} {loaded ? <b>{model.counts.all}</b> : null}
                </button>
                {UTILITIES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={utility === value}
                    onClick={() => go({ utility: value })}
                  >
                    <Icon name={UTILITY_ICON[value]} />
                    {utilities(value)} {loaded ? <b>{model.counts[value]}</b> : null}
                  </button>
                ))}
              </div>
            </div>

            <div className="ox-find">
              <PlacePicker
                scope={scope}
                tallies={model.tallies}
                hrefFor={(next) => outagesPath(locale, next)}
                onSelect={selectScope}
                onHover={setHot}
              />
              <label className="ox-search">
                <SearchIcon aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  placeholder={t("search")}
                  aria-label={t("search")}
                  autoComplete="off"
                  enterKeyHint="search"
                  onChange={(event) => setQuery(event.target.value)}
                />
                {query ? (
                  <button type="button" aria-label={t("clearSearch")} onClick={() => setQuery("")}>
                    <XIcon aria-hidden="true" />
                  </button>
                ) : null}
              </label>

              {view === "planned" && model.days.length > 1 ? (
                <div className="ox-days" role="group" aria-label={t("days.label")}>
                  <button type="button" aria-pressed={day === null} onClick={() => setDay(null)}>
                    {t("days.any")}
                  </button>
                  {model.days.map((ahead) => (
                    <button
                      key={ahead}
                      type="button"
                      aria-pressed={day === ahead}
                      onClick={() => setDay(ahead)}
                    >
                      {dayName(ahead)}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {loaded ? (
              <p className="sr-only" aria-live="polite">
                {summary.place}: {summary.count}
              </p>
            ) : null}

            {stale.map((id) => (
              <p key={id} className="ox-stale">
                <Icon name="clock" />
                {t("stale", { utility: utilities(id) })}
              </p>
            ))}

            {!loaded ? (
              <div className="ox-empty bad">
                <span>
                  <Icon name="warn" />
                </span>
                <b>{t("unavailable.title")}</b>
                <p>{t("unavailable.text")}</p>
                <button type="button" disabled={loading} onClick={retry}>
                  {t("unavailable.retry")}
                </button>
              </div>
            ) : groups.length === 0 ? (
              // The green tick says "nothing is off". A filter that hides outages must not say it.
              <div className={cn("ox-empty", filtered && "none")}>
                <span>{filtered ? <SearchIcon aria-hidden /> : <Icon name="check" />}</span>
                <b>
                  {query.trim()
                    ? t("empty.search")
                    : view === "now"
                      ? t("empty.now")
                      : t("empty.planned")}
                </b>
                {filtered ? (
                  <button type="button" onClick={reset}>
                    {t("empty.reset")}
                  </button>
                ) : null}
              </div>
            ) : (
              // A new key replays the entrance when the list is a different list.
              <div className="ox-groups" key={`${view}|${utility}|${scope}|${day}`}>
                {groups.map((group) => (
                  <section key={group.key} className="ox-group" data-tone={group.tone}>
                    <h2>
                      <i aria-hidden="true" />
                      {group.title}
                      <span>{group.items.length}</span>
                    </h2>
                    <ul>
                      {group.items.map((outage, index) => (
                        <li key={outage.id} style={{ "--i": Math.min(index, 8) } as CSSProperties}>
                          <OutageCard
                            outage={outage}
                            now={now}
                            text={text}
                            lit={hotOutage === outage.id}
                            shown={focus === outage.id}
                            onOpen={openOutage}
                            onHover={(place, id) => {
                              setHot(place);
                              setHotOutage(id);
                            }}
                          />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}

            {loaded && feed.demo ? <p className="ox-eg">{t("demoNote")}</p> : null}
          </section>
        </div>

        {children}
      </main>

      <OutageDetail
        outage={opened}
        open={openId !== null && loaded}
        now={now}
        text={text}
        onClose={closeOutage}
        onShowOnMap={showOnMap}
      />
    </>
  );
}

/* ------------------------------------------------------------------ parts */

function Stat({
  tone,
  value,
  label,
  note,
  onClick,
}: {
  tone: "red" | "amber" | "plain";
  /** `null` when there is no list to count: a zero would say "all is well". */
  value: number | null;
  label: string;
  note: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="ox-stat"
      data-tone={tone}
      data-zero={!value || undefined}
      onClick={onClick}
    >
      <b suppressHydrationWarning>{value ?? "–"}</b>
      <span>
        <i aria-hidden="true" />
        {label}
      </span>
      <small>{note}</small>
    </button>
  );
}

function OutageCard({
  outage,
  now,
  text,
  lit,
  shown,
  onOpen,
  onHover,
}: {
  outage: Shown;
  now: number;
  text: OutageText;
  /** The pointer is on this outage on the street map. */
  lit: boolean;
  /** The street map shows this outage closely. */
  shown: boolean;
  onOpen: (id: string) => void;
  /** The place and the outage in hand; both `null` when the card is let go. */
  onHover: (place: Scope | null, id: string | null) => void;
}) {
  const t = useTranslations("Live");
  const progress = outage.timing === "live" ? progressAt(outage, now) : null;
  const more = outage.addressEntries.length - 2;
  // A notice that names a town says more than the province's name alone.
  const town = outage.regionId && !isDistrict(outage.regionId) ? outage.region : null;

  return (
    <button
      type="button"
      className="oc"
      data-kind={outage.kind}
      data-timing={outage.timing}
      data-lit={lit || undefined}
      data-shown={shown || undefined}
      onClick={() => onOpen(outage.id)}
      onPointerEnter={() => onHover(outage.regionId, outage.id)}
      onPointerLeave={() => onHover(null, null)}
      onFocus={() => onHover(outage.regionId, outage.id)}
      onBlur={() => onHover(null, null)}
    >
      <span className={cn("tile", outage.utility)}>
        <Icon name={UTILITY_ICON[outage.utility]} />
      </span>
      <span className="oc-main">
        <span className="oc-top">
          <b lang={outage.regionId ? undefined : "hy"}>{text.title(outage)}</b>
          <KindChip outage={outage} />
        </span>
        <span className="oc-time" suppressHydrationWarning>
          {text.when(outage)}
        </span>
        {progress !== null ? (
          <i className="oc-meter" style={{ "--p": progress } as CSSProperties} />
        ) : null}
        <span className="oc-addr" lang="hy">
          {town ? <em>{town}</em> : null}
          {outage.addressEntries.slice(0, 2).join(" · ")}
          {more > 0 ? <u>+{more}</u> : null}
        </span>
        {outage.affectedCount ? (
          <span className="oc-foot">{t("affects", { n: outage.affectedCount })}</span>
        ) : null}
      </span>
      <Icon name="chev" className="oc-go" />
    </button>
  );
}
