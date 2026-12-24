"use client";

import type { Feature, FeatureCollection } from "geojson";
import { MinusIcon, PlusIcon, ScanIcon } from "lucide-react";
import {
  addProtocol,
  getVersion,
  Map as GlMap,
  setWorkerUrl,
  type ExpressionSpecification,
  type FilterSpecification,
  type GeoJSONSource,
  type PointLike,
} from "maplibre-gl";
import { useLocale, useTranslations } from "next-intl";
import { Protocol } from "pmtiles";
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";

import { Icon } from "@/components/icon";
import { useMediaQuery } from "@/hooks/use-browser-state";
import { boundsOf, districtPoints, MAP_LIMITS, ringsOf, type Bounds } from "@/lib/geo/camera";
import { streetStyle } from "@/lib/geo/street-style";
import { inYerevan, regionKey } from "@/lib/outages/regions";
import type { LocatedOutage } from "@/lib/outages/streets";
import type { Scope } from "@/lib/outages/types";
import { UTILITY_ICON, type Utility } from "@/lib/site";

import { Counts } from "./counts";

/** An outage the street map can show: what it is, and where. */
export type MapOutage = {
  id: string;
  tone: "red" | "amber";
  utility: Utility;
  title: string;
  when: string;
  where: LocatedOutage;
};

type StreetMapProps = {
  /** The place to show; `null` while the drawing of the country is on screen. */
  scope: Scope | null;
  outages: readonly MapOutage[];
  /** The outage under the pointer in the list. */
  lit: string | null;
  /** The outage the map was asked to show closely. */
  focus: string | null;
  /** The map has drawn the place it was asked for. */
  onSettle: () => void;
  /** The browser cannot draw the map, or the map file did not load. */
  onFail: () => void;
  onLit: (id: string | null) => void;
  onFocus: (id: string | null) => void;
  onSelect: (scope: Scope) => void;
};

/* The map's own code runs in a worker, and its file is one archive read in
   pieces. Both are told where they are once, before the first map. */
let prepared = false;
function prepare() {
  if (prepared) return;
  prepared = true;
  setWorkerUrl(`${window.location.origin}/map/maplibre-gl-worker.mjs?v=${getVersion()}`);
  addProtocol("pmtiles", new Protocol().tile);
}

/** The drawing leaves this much room at its sides; the street map matches it. */
const FRAME = { top: 0, bottom: 0, left: 18, right: 18 };
const FLIGHT = 1100;
/** Outages closer than this on screen share one sign. */
const CROWD = 40;
/** From here in, a crowd is one street: zooming closer would not part it. */
const CLOSE = 15.4;

const corners = ([west, south, east, north]: Bounds): [[number, number], [number, number]] => [
  [west, south],
  [east, north],
];

const WORLD = [
  [-180, -85],
  [180, -85],
  [180, 85],
  [-180, 85],
  [-180, -85],
];

/** The chosen place: the shade around it, its border, and Yerevan's districts. */
function placeData(scope: Scope, nameOf: (id: Scope) => string): FeatureCollection {
  const rings = ringsOf(scope);
  const features: Feature[] = [
    {
      type: "Feature",
      properties: { is: "outside" },
      geometry: { type: "Polygon", coordinates: [WORLD, ...rings.outer] },
    },
    {
      type: "Feature",
      properties: { is: "edge" },
      geometry: { type: "MultiLineString", coordinates: [...rings.outer, ...rings.holes] },
    },
  ];
  if (inYerevan(scope)) {
    for (const { id, at } of districtPoints()) {
      if (id === scope) continue;
      features.push(
        {
          type: "Feature",
          properties: { is: "part" },
          geometry: { type: "MultiLineString", coordinates: ringsOf(id).outer },
        },
        {
          type: "Feature",
          properties: { is: "name", id, name: nameOf(id as Scope) },
          geometry: { type: "Point", coordinates: at },
        },
      );
    }
  }
  return { type: "FeatureCollection", features };
}

/** The streets, houses and whole villages of the outages. */
function outageData(outages: readonly MapOutage[]): FeatureCollection {
  const features: Feature[] = [];
  for (const { id, tone, where } of outages) {
    for (const street of where.streets) {
      if (street.lines.length > 0) {
        features.push({
          type: "Feature",
          properties: { o: id, tone, is: "street", whole: street.whole ? 1 : 0 },
          geometry: { type: "MultiLineString", coordinates: street.lines },
        });
      }
      if (street.houses.length > 0) {
        features.push({
          type: "Feature",
          properties: { o: id, tone, is: "house" },
          geometry: { type: "MultiPoint", coordinates: street.houses },
        });
      }
    }
    for (const place of where.places) {
      if (!place.whole) continue;
      features.push({
        type: "Feature",
        properties: { o: id, tone, is: "area" },
        geometry: { type: "Point", coordinates: place.at },
      });
    }
  }
  return { type: "FeatureCollection", features };
}

const litFilter = (is: string, ids: readonly string[]): FilterSpecification => [
  "all",
  ["==", ["get", "is"], is],
  ["in", ["get", "o"], ["literal", ids]],
];

/**
 * The street map of one place: real streets, with the streets and houses of
 * the outages in colour. It appears once the drawing of the country has zoomed
 * in to a place, on exactly the same piece of the earth.
 *
 * Like the drawing, it is for the pointer and for touch. The list beside it
 * says the same in words and is what a keyboard and a screen reader use.
 */
export default function StreetMap({
  scope,
  outages,
  lit,
  focus,
  onSettle,
  onFail,
  onLit,
  onFocus,
  onSelect,
}: StreetMapProps) {
  const t = useTranslations("Live");
  const regions = useTranslations("Regions");
  const locale = useLocale();
  // Beside the list and with a mouse, the wheel zooms the map. Anywhere else it must scroll the page.
  const roomy = useMediaQuery("(min-width: 1000px) and (hover: hover) and (pointer: fine)");

  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<GlMap | null>(null);
  const [firstScope] = useState(scope);
  /** The place the camera is on; `null` while the map is hidden. */
  const cameraOn = useRef<Scope | null>(null);
  const underPointer = useRef<string | null>(null);

  const settled = useEffectEvent(onSettle);
  const failed = useEffectEvent(onFail);
  const light = useEffectEvent(onLit);
  const focusOn = useEffectEvent(onFocus);
  const select = useEffectEvent(onSelect);
  const districtName = useEffectEvent((id: Scope) => regions(regionKey(id)));
  const words = useEffectEvent(() => ({
    label: t("map.streets"),
    "CooperativeGesturesHandler.WindowsHelpText": t("map.wheelCtrl"),
    "CooperativeGesturesHandler.MacHelpText": t("map.wheelCmd"),
    "CooperativeGesturesHandler.MobileHelpText": t("map.twoFingers"),
  }));

  /* ---- the map itself, made once */
  useEffect(() => {
    if (!container.current) return;
    prepare();

    let gl: GlMap;
    try {
      const { label, ...help } = words();
      gl = new GlMap({
        container: container.current,
        style: streetStyle(locale, window.location.origin),
        bounds: corners(boundsOf(firstScope)),
        fitBoundsOptions: { padding: FRAME },
        maxBounds: corners(MAP_LIMITS),
        minZoom: 6,
        maxZoom: 17.5,
        attributionControl: false,
        cooperativeGestures: true,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        renderWorldCopies: false,
        fadeDuration: 180,
        locale: help,
      });
      gl.touchZoomRotate.disableRotation();
      gl.keyboard.disableRotation();
      gl.getCanvas().setAttribute("aria-label", label);
    } catch {
      // No WebGL: the drawing and the list stay.
      failed();
      return;
    }

    let loaded = false;
    gl.once("load", () => {
      loaded = true;
      setMap(gl);
    });
    // After it has loaded, a tile that fails is a hole in the map, not the end of it.
    gl.on("error", () => {
      if (!loaded) failed();
    });
    return () => {
      gl.remove();
      setMap(null);
    };
  }, [locale, firstScope]);

  useEffect(() => {
    if (!map) return;
    if (roomy) map.cooperativeGestures.disable();
    else map.cooperativeGestures.enable();
  }, [map, roomy]);

  /* ---- the camera follows the chosen place */
  useEffect(() => {
    if (!map) return;
    if (scope === null) {
      cameraOn.current = null;
      return;
    }
    (map.getSource("place") as GeoJSONSource).setData(placeData(scope, (id) => districtName(id)));

    const from = cameraOn.current;
    cameraOn.current = scope;
    // Hidden until now: be there at once. On screen: fly, so the way is seen.
    if (from !== scope) {
      map.fitBounds(corners(boundsOf(scope)), {
        padding: FRAME,
        duration: from === null ? 0 : FLIGHT,
      });
    }

    // Tell the page once the place is drawn, however long the tiles take.
    let told = false;
    const tell = () => {
      if (told) return;
      told = true;
      settled();
    };
    const whenIdle = () => tell();
    map.once("idle", whenIdle);
    map.triggerRepaint();
    const giveUp = setTimeout(tell, 5000);
    return () => {
      told = true;
      map.off("idle", whenIdle);
      clearTimeout(giveUp);
    };
  }, [map, scope]);

  /* ---- the outages */
  useEffect(() => {
    if (!map) return;
    (map.getSource("outages") as GeoJSONSource).setData(outageData(outages));
  }, [map, outages]);

  // The lit outage is drawn again on top, in white; with one in focus the rest step back.
  useEffect(() => {
    if (!map) return;
    const ids = [focus, lit].filter((id): id is string => id !== null);
    map.setFilter("lit-glow", litFilter("street", ids));
    map.setFilter("lit-street", litFilter("street", ids));
    map.setFilter("lit-house", litFilter("house", ids));

    const others = (full: number, faint: number): number | ExpressionSpecification =>
      focus === null ? full : ["case", ["==", ["get", "o"], focus], full, faint];
    map.setPaintProperty(
      "outage-street",
      "line-opacity",
      focus === null
        ? ["case", ["==", ["get", "whole"], 1], 1, 0.62]
        : ["case", ["==", ["get", "o"], focus], 1, 0.22],
    );
    map.setPaintProperty("outage-glow", "line-opacity", others(0.3, 0.08));
    map.setPaintProperty("outage-house", "circle-opacity", others(1, 0.25));
    map.setPaintProperty("outage-house", "circle-stroke-opacity", others(1, 0.25));
  }, [map, focus, lit]);

  /* ---- an outage in focus is shown closely; letting go of it shows the place again */
  const focused = focus === null ? null : (outages.find((outage) => outage.id === focus) ?? null);
  const focusBox = focused?.where.box ?? null;
  const focusKey = focusBox ? `${focus}|${focusBox.join(",")}` : null;
  const wasFocused = useRef(false);

  const showFocus = useEffectEvent(() => {
    if (!map || !container.current) return;
    const { clientWidth: width, clientHeight: height } = container.current;
    if (focusBox) {
      wasFocused.current = true;
      map.fitBounds(corners(focusBox), {
        // Room for the outage's card at the bottom of the map.
        padding: {
          top: height * 0.14,
          bottom: Math.min(190, height * 0.38),
          left: width * 0.14,
          right: width * 0.14,
        },
        maxZoom: 16,
        duration: FLIGHT,
      });
    } else if (wasFocused.current && cameraOn.current) {
      wasFocused.current = false;
      map.fitBounds(corners(boundsOf(cameraOn.current)), { padding: FRAME, duration: FLIGHT });
    }
  });
  useEffect(() => {
    showFocus();
  }, [map, focusKey]);

  /* ---- pointing at a street */
  useEffect(() => {
    if (!map) return;

    const at = (point: { x: number; y: number }): string | null => {
      const near: [PointLike, PointLike] = [
        [point.x - 5, point.y - 5],
        [point.x + 5, point.y + 5],
      ];
      const precise = map.queryRenderedFeatures(near, {
        layers: ["outage-house", "outage-street"],
      });
      const hit = precise[0] ?? map.queryRenderedFeatures(near, { layers: ["outage-area"] })[0];
      return (hit?.properties.o as string | undefined) ?? null;
    };
    const districtAt = (point: { x: number; y: number }): Scope | null => {
      const hit = map.queryRenderedFeatures([point.x, point.y], { layers: ["district-name"] })[0];
      return (hit?.properties.id as Scope | undefined) ?? null;
    };

    const move = (event: { point: { x: number; y: number } }) => {
      const id = at(event.point);
      map.getCanvas().style.cursor = id || districtAt(event.point) ? "pointer" : "";
      if (id === underPointer.current) return;
      underPointer.current = id;
      light(id);
    };
    const leave = () => {
      if (underPointer.current === null) return;
      underPointer.current = null;
      light(null);
    };
    const click = (event: { point: { x: number; y: number } }) => {
      const id = at(event.point);
      if (id) return focusOn(id);
      const district = districtAt(event.point);
      if (district) return select(district);
      focusOn(null);
    };

    map.on("mousemove", move);
    map.on("mouseout", leave);
    map.on("click", click);
    return () => {
      map.off("mousemove", move);
      map.off("mouseout", leave);
      map.off("click", click);
    };
  }, [map]);

  const showPlace = () => {
    if (map && scope) map.fitBounds(corners(boundsOf(scope)), { padding: FRAME, duration: 700 });
  };

  return (
    <div className="gmap">
      <div ref={container} className="gmap-canvas" />
      {map ? (
        <>
          <Signs
            map={map}
            outages={outages}
            lit={lit}
            focus={focus}
            many={(n) => t("map.several", { n })}
            onLit={onLit}
            onFocus={onFocus}
          />
          <div className="gmap-zoom">
            <button type="button" aria-label={t("map.zoomIn")} onClick={() => map.zoomIn()}>
              <PlusIcon aria-hidden="true" />
            </button>
            <button type="button" aria-label={t("map.zoomOut")} onClick={() => map.zoomOut()}>
              <MinusIcon aria-hidden="true" />
            </button>
            <button type="button" aria-label={t("map.whole")} onClick={showPlace}>
              <ScanIcon aria-hidden="true" />
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ signs
   One sign per outage, at a point that is on the outage. Outages that would
   overlap on screen share a sign with their numbers, like a place on the
   drawing; zooming in parts them. */

type Crowd = { key: string; at: [number, number]; members: MapOutage[] };

function crowds(map: GlMap, outages: readonly MapOutage[]): Crowd[] {
  // An emergency leads its crowd: the sign sits where it is.
  const sorted = [...outages].sort((a, b) => Number(b.tone === "red") - Number(a.tone === "red"));
  const found: (Crowd & { x: number; y: number })[] = [];
  for (const outage of sorted) {
    const at = outage.where.at;
    if (!at) continue;
    const { x, y } = map.project(at);
    const near = found.find((crowd) => Math.hypot(crowd.x - x, crowd.y - y) < CROWD);
    if (near) near.members.push(outage);
    else found.push({ key: "", at, x, y, members: [outage] });
  }
  return found.map(({ at, members }) => ({
    key: members.map((member) => member.id).join("+"),
    at,
    members,
  }));
}

function Signs({
  map,
  outages,
  lit,
  focus,
  many,
  onLit,
  onFocus,
}: {
  map: GlMap;
  outages: readonly MapOutage[];
  lit: string | null;
  focus: string | null;
  many: (n: number) => string;
  onLit: (id: string | null) => void;
  onFocus: (id: string | null) => void;
}) {
  // Which outages share a sign depends on the zoom, in steps of a third of a level.
  const [step, setStep] = useState(() => Math.round(map.getZoom() * 3));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shown = useMemo(() => crowds(map, outages), [map, outages, step]);
  const nodes = useRef(new Map<string, HTMLElement>());

  const place = useEffectEvent(() => {
    for (const crowd of shown) {
      const node = nodes.current.get(crowd.key);
      if (!node) continue;
      const { x, y } = map.project(crowd.at);
      node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  });

  // Signs move with the map in the same frame, without React.
  useEffect(() => {
    const move = () => {
      place();
      setStep(Math.round(map.getZoom() * 3));
    };
    map.on("move", move);
    map.on("resize", move);
    return () => {
      map.off("move", move);
      map.off("resize", move);
    };
  }, [map]);
  useLayoutEffect(() => {
    place();
  }, [shown]);

  function open(crowd: Crowd) {
    const [first] = crowd.members;
    if (crowd.members.length === 1) return onFocus(first.id);

    const boxes = crowd.members.flatMap((member) => (member.where.box ? [member.where.box] : []));
    const tight = map.getZoom() >= CLOSE || boxes.length === 0;
    if (tight) {
      // One street, several outages: each press shows the next.
      const current = crowd.members.findIndex((member) => member.id === focus);
      return onFocus(crowd.members[(current + 1) % crowd.members.length].id);
    }
    const around: Bounds = [
      Math.min(...boxes.map((box) => box[0])),
      Math.min(...boxes.map((box) => box[1])),
      Math.max(...boxes.map((box) => box[2])),
      Math.max(...boxes.map((box) => box[3])),
    ];
    map.fitBounds(corners(around), { padding: 90, maxZoom: 16, duration: 900 });
  }

  return (
    <div className="gmap-signs" aria-hidden="true">
      {shown.map((crowd) => {
        const [first] = crowd.members;
        const single = crowd.members.length === 1;
        const emergency = crowd.members.filter((member) => member.tone === "red").length;
        const on = crowd.members.some((member) => member.id === focus);
        const hot = crowd.members.some((member) => member.id === lit);
        return (
          <button
            key={crowd.key}
            ref={(node) => {
              if (node) nodes.current.set(crowd.key, node);
              else nodes.current.delete(crowd.key);
            }}
            type="button"
            tabIndex={-1}
            className={single ? "gsign" : "gsign many"}
            data-tone={emergency > 0 ? "red" : "amber"}
            data-on={on || undefined}
            data-lit={hot || undefined}
            onClick={() => open(crowd)}
            onPointerEnter={() => single && onLit(first.id)}
            onPointerLeave={() => single && onLit(null)}
          >
            {single ? (
              <span className={`tile ${first.utility}`}>
                <Icon name={UTILITY_ICON[first.utility]} />
              </span>
            ) : (
              <Counts tally={{ emergency, planned: crowd.members.length - emergency }} />
            )}
            <span className="gsign-tip">
              <b>{single ? first.title : many(crowd.members.length)}</b>
              {single ? <small>{first.when}</small> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
