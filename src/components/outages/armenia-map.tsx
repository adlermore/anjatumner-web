"use client";

import { ArrowDownIcon, ArrowLeftIcon, XIcon, ZoomInIcon } from "lucide-react";
import { animate } from "motion/react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";

import { Icon } from "@/components/icon";
import { usePrefersReducedMotion } from "@/hooks/use-browser-state";
import {
  CITY_BOX,
  CITY_OUTLINE,
  COUNTRY_OUTLINE,
  DISTRICT_SHAPES,
  LAKE_AT,
  LAKE_SHAPE,
  MAP_VIEWS,
  PROVINCE_SHAPES,
  type MapView,
} from "@/lib/geo/armenia";
import { viewOf } from "@/lib/geo/camera";
import { inYerevan, isDistrict, regionKey } from "@/lib/outages/regions";
import type { Scope } from "@/lib/outages/types";
import { UTILITIES, UTILITY_ICON } from "@/lib/site";
import { cn } from "@/lib/utils";

import { Counts, type Tallies, type Tally } from "./counts";
import { isPlainClick } from "./links";
import type { MapOutage } from "./street-map";

export { Counts, type Tallies, type Tally } from "./counts";

/* The street map is a large piece of code that only a visitor who opens a
   place needs: it is fetched then, or a moment earlier, when the pointer
   comes to the map. */
const loadStreetMap = () => import("./street-map");
const StreetMap = dynamic(loadStreetMap, { ssr: false });

type ArmeniaMapProps = {
  scope: Scope | null;
  tallies: Tallies;
  /** A place to light up from outside: the list row or the name under the pointer. */
  hot: Scope | null;
  /** The outages of the list that the street map can show. */
  outages: readonly MapOutage[];
  /** How many outages the list has: the map says when it shows fewer. */
  listed: number;
  /** The outage under the pointer, in the list or on the map. */
  litOutage: string | null;
  /** The outage the street map shows closely. */
  focus: string | null;
  onLitOutage: (id: string | null) => void;
  onFocus: (id: string | null) => void;
  /** Open an outage in full. */
  onOpen: (id: string) => void;
  /** What the numbers count, e.g. "Now · Water". */
  caption: string;
  /** The list in a few words, e.g. "Lori" and "2 outages": the phone's way down to it. */
  summary: { place: string; count: string };
  /** There is no list: the map must not look like a country without outages. */
  unavailable: boolean;
  /** Outages whose notice names no district: they are in the list only. */
  unplaced: number;
  hrefFor: (scope: Scope | null) => string;
  onSelect: (scope: Scope | null) => void;
  onShowList: () => void;
};

const NONE: Tally = { emergency: 0, planned: 0, el: 0, wa: 0, ga: 0 };

/** Places whose name is written above the number: below, it would cover a neighbour. */
const NAME_ABOVE: ReadonlySet<string> = new Set([
  "aragatsotn",
  "kotayk",
  "avan",
  "davtashen",
  "kanaker_zeytun",
]);

/**
 * The dotted line from Yerevan to its enlarged picture in the corner. It
 * leaves the city to the west and passes between the names of Armavir and
 * Yerevan.
 */
const LEAD_TO_CITY = "M292 474C244 478 214 566 176 686";

/** Zooming in a straight line would rush at the end; this keeps a steady pace. */
function between(from: MapView, to: MapView, progress: number): MapView {
  const width = from[2] * (to[2] / from[2]) ** progress;
  // Two views of one size: only the place changes.
  const share = to[2] === from[2] ? progress : (width - from[2]) / (to[2] - from[2]);
  return [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    width,
    from[3] + (to[3] - from[3]) * share,
  ];
}

/**
 * Two maps in one card. First a drawing of Armenia by province, with Yerevan
 * enlarged in the corner: it counts the outages of each place. Choosing a
 * place zooms the drawing in to it, and then the street map takes over on the
 * same piece of the earth, with the streets and houses of the outages in
 * colour (street-map.tsx).
 *
 * Both are for the pointer and for touch. The place picker by the search
 * field and the list say the same in words and are what a keyboard reaches.
 */
export function ArmeniaMap({
  scope,
  tallies,
  hot,
  outages,
  listed,
  litOutage,
  focus,
  onLitOutage,
  onFocus,
  onOpen,
  caption,
  summary,
  unavailable,
  unplaced,
  hrefFor,
  onSelect,
  onShowList,
}: ArmeniaMapProps) {
  const t = useTranslations("Live");
  const regions = useTranslations("Regions");
  const utilities = useTranslations("Utility");
  const reducedMotion = usePrefersReducedMotion();

  const open = scope !== null;
  const level = inYerevan(scope) ? "yerevan" : "country";
  const [hover, setHover] = useState<Scope | null>(null);

  /* ---- the street map takes over once the drawing has arrived at a place */
  const [everOpen, setEverOpen] = useState(open);
  const [wasOpen, setWasOpen] = useState(open);
  /** The drawing has finished zooming in. A page opened on a place starts there. */
  const [arrived, setArrived] = useState(open);
  /** The street map has drawn the place. */
  const [settled, setSettled] = useState(false);
  const [failed, setFailed] = useState(false);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setEverOpen(true);
    else {
      setArrived(false);
      setSettled(false);
    }
  }
  const streets = open && arrived && settled && !failed;
  const covered = useRef(false);
  useEffect(() => {
    covered.current = streets;
  }, [streets]);

  // React draws the first view; every later one is animated by hand.
  const svg = useRef<SVGSVGElement>(null);
  const [firstView] = useState(() => viewOf(scope));
  const shownView = useRef<MapView>(firstView);

  useEffect(() => {
    const from = shownView.current;
    const to = viewOf(scope);
    const show = (view: MapView) => {
      shownView.current = view;
      svg.current?.setAttribute("viewBox", view.join(" "));
    };
    // Behind the street map nobody sees the drawing move: it is simply there.
    const still = from === to || reducedMotion || covered.current;
    // A longer way takes a little longer: the country to a district is 27 times closer.
    const steps = Math.abs(Math.log2(from[2] / to[2]));
    const zoom = animate(0, 1, {
      duration: still ? 0 : 0.55 + 0.13 * steps,
      ease: [0.77, 0, 0.175, 1],
      onUpdate: (progress) => show(progress === 1 ? to : between(from, to, progress)),
      onComplete: () => {
        show(to);
        setArrived(scope !== null);
      },
    });
    return () => zoom.stop();
  }, [scope, reducedMotion]);

  const name = (id: Scope) => regions(regionKey(id));
  const tally = (id: Scope) => tallies[id] ?? NONE;
  const tone = (id: Scope) => {
    const { emergency, planned } = tally(id);
    return emergency > 0 ? "red" : planned > 0 ? "amber" : "calm";
  };

  // A district lit from the list lights the whole city while it is one shape.
  const lit = hover ?? hot;
  const isLit = (id: Scope) =>
    lit === id || (id === "yerevan" && level === "country" && isDistrict(lit));

  /** Choosing the chosen place again goes one step back out. */
  function choose(id: Scope | null) {
    if (id !== null && id === scope) onSelect(isDistrict(id) ? "yerevan" : null);
    else onSelect(id);
  }
  const follow = (id: Scope | null) => (event: MouseEvent) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    choose(id);
  };
  const pointer = (id: Scope) => ({
    onPointerEnter: () => setHover(id),
    onPointerLeave: () => setHover(null),
  });

  const view = viewOf(scope);
  const pins = level === "country" ? PROVINCE_SHAPES : DISTRICT_SHAPES;
  const spot = (at: readonly [number, number]) => ({
    x: (at[0] - view[0]) / view[2],
    y: (at[1] - view[1]) / view[3],
  });
  const position = (at: readonly [number, number]) => {
    const { x, y } = spot(at);
    return { left: `${x * 100}%`, top: `${y * 100}%` };
  };

  /* The corner picture shows the other scale: the city from the country, the
     country from any place. */
  const corner = open ? PROVINCE_SHAPES : DISTRICT_SHAPES;
  const cornerPlace = hover !== null && corner.some((shape) => shape.id === hover) ? hover : null;
  const cornerTally = cornerPlace ? tally(cornerPlace) : open ? null : tally("yerevan");
  // On the small Armenia the place in hand is marked: a district as its city.
  const here = isDistrict(scope) ? "yerevan" : scope;
  // One step back out: a district to its city, anything else to the country.
  const parent: Scope | null = isDistrict(scope) ? "yerevan" : null;

  const shownOutage = streets ? (outages.find((outage) => outage.id === focus) ?? null) : null;

  // The card that follows the pointer explains the place's numbers in words.
  const tippedShape = hover === null ? undefined : pins.find((shape) => shape.id === hover);
  const tip = tippedShape
    ? { id: tippedShape.id as Scope, at: tippedShape.at, tally: tally(tippedShape.id as Scope) }
    : null;

  return (
    <div
      className="omap"
      data-level={level}
      data-open={open || undefined}
      data-streets={streets || undefined}
      data-off={unavailable || undefined}
      onPointerEnter={() => void loadStreetMap()}
    >
      <header className="omap-head">
        <p>
          <b>{scope ? name(scope) : regions("armenia")}</b>
          <span>{caption}</span>
        </p>
        {open ? (
          <button
            type="button"
            className="omap-back"
            aria-label={t("map.backTo", { place: regions(parent ?? "armenia") })}
            onClick={() => onSelect(parent)}
          >
            <ArrowLeftIcon aria-hidden="true" />
            {regions(parent ?? "armenia")}
          </button>
        ) : null}
        <ul className="omap-legend" aria-hidden="true">
          <li className="r">
            <Icon name="warn" />
            {t("map.emergency")}
          </li>
          <li className="a">
            <Icon name="cal" />
            {t("map.planned")}
          </li>
        </ul>
      </header>

      <div className="omap-area">
        {unavailable ? <p className="omap-off">{t("unavailable.title")}</p> : null}
        <div className="omap-box">
          <svg ref={svg} viewBox={firstView.join(" ")} aria-hidden="true" focusable="false">
            <path className="omap-halo" d={COUNTRY_OUTLINE} />

            <g className="omap-provinces">
              {PROVINCE_SHAPES.map((shape, index) => {
                const id = shape.id as Scope;
                return (
                  <path
                    key={id}
                    d={shape.d}
                    className="omap-shape"
                    style={{ "--i": index } as CSSProperties}
                    data-tone={tone(id)}
                    data-on={scope === id || undefined}
                    data-lit={isLit(id) || undefined}
                    onClick={() => choose(id)}
                    {...pointer(id)}
                  />
                );
              })}
            </g>
            <path className="omap-lake" d={LAKE_SHAPE} />
            <path className="omap-lead" d={LEAD_TO_CITY} />

            <g className="omap-districts">
              {DISTRICT_SHAPES.map((shape) => {
                const id = shape.id as Scope;
                return (
                  <path
                    key={id}
                    d={shape.d}
                    className="omap-shape"
                    data-tone={tone(id)}
                    data-on={scope === id || undefined}
                    data-lit={isLit(id) || undefined}
                    onClick={() => choose(id)}
                    {...pointer(id)}
                  />
                );
              })}
              <path className="omap-city" d={CITY_OUTLINE} />
            </g>
          </svg>

          {/* The numbers stay the same size at any zoom, so they are not in the drawing. */}
          <div className="omap-pins" key={scope ?? "armenia"} aria-hidden="true">
            {open ? null : (
              <span className="omap-water" style={position(LAKE_AT)}>
                {t("map.lake")}
              </span>
            )}

            {pins.map((shape, index) => {
              const id = shape.id as Scope;
              const counts = tally(id);
              return (
                <a
                  key={id}
                  href={hrefFor(id)}
                  tabIndex={-1}
                  className={cn("omap-pin", id === "yerevan" && "city")}
                  style={{ ...position(shape.at), "--i": index } as CSSProperties}
                  data-tone={tone(id)}
                  data-up={NAME_ABOVE.has(id) || undefined}
                  data-on={scope === id || undefined}
                  data-lit={isLit(id) || undefined}
                  onClick={follow(id)}
                  {...pointer(id)}
                >
                  {counts.emergency + counts.planned > 0 ? <Counts tally={counts} /> : <i />}
                  <span className="omap-name">{name(id)}</span>
                </a>
              );
            })}

            {tip ? (
              <div
                className="omap-tip"
                data-side={spot(tip.at).x < 0.3 ? "start" : spot(tip.at).x > 0.7 ? "end" : "mid"}
                data-below={spot(tip.at).y < 0.27 || undefined}
                style={position(tip.at)}
              >
                <b>{name(tip.id)}</b>
                <TallyLines
                  tally={tip.tally}
                  none={t("map.none")}
                  byUtility={UTILITIES.filter((id) => tip.tally[id] > 0)
                    .map((id) => `${utilities(id)} ${tip.tally[id]}`)
                    .join(" · ")}
                />
                {tip.id === scope ? null : (
                  <small>{tip.id === "yerevan" ? t("map.zoom") : t("map.open")}</small>
                )}
              </div>
            ) : null}
          </div>
        </div>

        {everOpen && !failed ? (
          <div className="omap-streets" inert={!streets}>
            <StreetMap
              scope={scope}
              outages={outages}
              lit={litOutage}
              focus={focus}
              onSettle={() => setSettled(true)}
              onFail={() => setFailed(true)}
              onLit={onLitOutage}
              onFocus={onFocus}
              onSelect={onSelect}
            />
          </div>
        ) : null}
        {open && arrived && !streets ? (
          <p className="omap-wait" data-failed={failed || undefined}>
            {failed ? t("map.noStreets") : t("map.loading")}
          </p>
        ) : null}

        <div className="omap-dock" key={open ? "armenia" : "yerevan"}>
          <div
            className="omap-corner"
            data-lit={(!open && isLit("yerevan")) || undefined}
            data-far={open || undefined}
          >
            <button
              type="button"
              aria-label={open ? t("map.back") : t("map.zoom")}
              onClick={() => onSelect(open ? null : "yerevan")}
            />
            <svg
              viewBox={(open ? MAP_VIEWS.country : CITY_BOX).join(" ")}
              aria-hidden="true"
              focusable="false"
            >
              {corner.map((shape) => {
                const id = shape.id as Scope;
                return (
                  <path
                    key={id}
                    d={shape.d}
                    className="omap-shape"
                    data-tone={tone(id)}
                    data-on={id === here || undefined}
                    data-lit={hover === id || undefined}
                    onClick={() => onSelect(id)}
                    {...pointer(id)}
                  />
                );
              })}
              {open ? (
                <path className="omap-lake" d={LAKE_SHAPE} />
              ) : (
                <path className="omap-city" d={CITY_OUTLINE} />
              )}
            </svg>
            <p aria-hidden="true">
              {open ? <ArrowLeftIcon /> : null}
              <b>{cornerPlace ? name(cornerPlace) : regions(open ? "armenia" : "yerevan")}</b>
              {cornerTally && cornerTally.emergency + cornerTally.planned > 0 ? (
                <Counts tally={cornerTally} />
              ) : null}
              {open ? null : <ZoomInIcon />}
            </p>
          </div>

          {shownOutage ? (
            <div className="omap-card" data-tone={shownOutage.tone} key={shownOutage.id}>
              <span className={cn("tile", shownOutage.utility)}>
                <Icon name={UTILITY_ICON[shownOutage.utility]} />
              </span>
              <p>
                <b>{shownOutage.title}</b>
                <span>{shownOutage.when}</span>
                <small>
                  {shownOutage.where.named > 0
                    ? t("map.streetsOf", {
                        n: shownOutage.where.streets.length,
                        m: shownOutage.where.named,
                      })
                    : t("map.wholePlace")}
                </small>
              </p>
              <button type="button" className="omap-more" onClick={() => onOpen(shownOutage.id)}>
                {t("map.details")}
                <Icon name="chev" />
              </button>
              <button
                type="button"
                className="omap-x"
                aria-label={t("map.letGo")}
                onClick={() => onFocus(null)}
              >
                <XIcon aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <footer className="omap-foot">
        <span className="omap-hint">
          {t(
            streets
              ? "map.hintStreets"
              : open && !failed
                ? "map.loading"
                : level === "yerevan"
                  ? "map.hintCity"
                  : "map.hintCountry",
          )}
        </span>
        {streets && outages.length < listed ? (
          <span title={t("map.onMapNote")}>{t("map.onMap", { n: outages.length, m: listed })}</span>
        ) : null}
        {unplaced > 0 && !open ? <span>{t("map.unplaced", { n: unplaced })}</span> : null}
        <span className="omap-credit" title={t(streets ? "map.tiles" : "map.credit")}>
          {streets ? (
            <a href="https://protomaps.com" target="_blank" rel="noreferrer">
              Protomaps
            </a>
          ) : null}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            © OpenStreetMap
          </a>
        </span>
      </footer>

      {/* On one column the list is below the map: this is the way down to it. */}
      <button type="button" className="omap-go" onClick={onShowList}>
        <span>
          <b>{summary.place}</b>
          <small>{summary.count}</small>
        </span>
        <b>
          {t("map.toList")}
          <ArrowDownIcon aria-hidden="true" />
        </b>
      </button>
    </div>
  );
}

/** The same numbers in words, for the card that follows the pointer. */
function TallyLines({ tally, none, byUtility }: { tally: Tally; none: string; byUtility: string }) {
  const t = useTranslations("Live");
  if (tally.emergency + tally.planned === 0) return <span className="u">{none}</span>;

  return (
    <>
      <span className="k">
        {tally.emergency > 0 ? (
          <i className="r">
            <Icon name="warn" />
            {t("map.emergencyCount", { n: tally.emergency })}
          </i>
        ) : null}
        {tally.planned > 0 ? (
          <i className="a">
            <Icon name="cal" />
            {t("map.plannedCount", { n: tally.planned })}
          </i>
        ) : null}
      </span>
      <span className="u">{byUtility}</span>
    </>
  );
}
