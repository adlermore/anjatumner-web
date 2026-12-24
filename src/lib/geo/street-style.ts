import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  StyleSpecification,
} from "maplibre-gl";

import { countryRings } from "./camera";

/**
 * How the street map looks: the site's night-green, with streets a little
 * lighter than the ground and nothing brighter than an outage.
 *
 * The map itself is one file on this site (`public/map/armenia.pmtiles`, made
 * by scripts/make-basemap.mjs from OpenStreetMap), so drawing it sends nothing
 * about the visitor to anyone else.
 */

export const RED = "#ff6b5c";
export const AMBER = "#ffc23d";

const NIGHT = "#041815";
const LAND = "#0a2924";
const TOWN = "#0d322c";
const GREEN = "#0b3526";
const WORKS = "#0e2d2c";
const WATER = "#0b3049";
const STREAM = "#124261";
const HOUSE = "#16453c";
const ROAD = "#2e6058";
const MAIN_ROAD = "#4b857a";
const ROAD_EDGE = "#061f1b";
const NAME = "#d5ece6";
const QUIET_NAME = "#8db3aa";
const HALO = "#04201c";

const SOURCE = "armenia";
const REGULAR = ["Noto Sans Regular"];
const MEDIUM = ["Noto Sans Medium"];
const ITALIC = ["Noto Sans Italic"];

/** A width that grows with the zoom the way a real street does. */
const grow = (...stops: number[]): ExpressionSpecification =>
  ["interpolate", ["exponential", 1.6], ["zoom"], ...stops] as ExpressionSpecification;

const steady = (...stops: number[]): ExpressionSpecification =>
  ["interpolate", ["linear"], ["zoom"], ...stops] as ExpressionSpecification;

const kind = (...kinds: string[]): FilterSpecification =>
  ["in", ["get", "kind"], ["literal", kinds]] as FilterSpecification;

const all = (...filters: FilterSpecification[]): FilterSpecification =>
  ["all", ...filters] as FilterSpecification;

/** Names in the reader's language where OpenStreetMap has one; Armenian otherwise. */
function nameIn(locale: string): ExpressionSpecification {
  if (locale === "ru" || locale === "en") {
    return ["coalesce", ["get", `name:${locale}`], ["get", "name"]];
  }
  return ["get", "name"];
}

/** A colour for an outage by its kind. */
export const TONE: ExpressionSpecification = ["match", ["get", "tone"], "red", RED, AMBER];

export const NO_OUTAGE: FilterSpecification = ["==", ["get", "o"], ""];

/**
 * @param origin The site's address: fonts and the map file need full addresses.
 */
export function streetStyle(locale: string, origin: string): StyleSpecification {
  const name = nameIn(locale);
  const country = countryRings();
  // Only what is in Armenia is named: the map file ends at the border.
  const inArmenia: FilterSpecification = [
    "within",
    { type: "MultiPolygon", coordinates: country.outer.map((ring) => [ring]) },
  ];

  const ground: LayerSpecification[] = [
    { id: "night", type: "background", paint: { "background-color": NIGHT } },
    {
      id: "land",
      type: "fill",
      source: SOURCE,
      "source-layer": "earth",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": LAND },
    },
    {
      id: "town",
      type: "fill",
      source: SOURCE,
      "source-layer": "landuse",
      filter: kind("residential"),
      paint: { "fill-color": TOWN, "fill-opacity": steady(8, 0.5, 12, 1) },
    },
    {
      id: "works",
      type: "fill",
      source: SOURCE,
      "source-layer": "landuse",
      filter: kind("industrial", "aerodrome", "railway", "military"),
      paint: { "fill-color": WORKS },
    },
    {
      id: "green",
      type: "fill",
      source: SOURCE,
      "source-layer": "landuse",
      filter: kind(
        "park",
        "forest",
        "wood",
        "garden",
        "nature_reserve",
        "cemetery",
        "pitch",
        "recreation_ground",
        "zoo",
      ),
      paint: { "fill-color": GREEN, "fill-opacity": steady(7, 0.55, 12, 0.9) },
    },
    {
      id: "square",
      type: "fill",
      source: SOURCE,
      "source-layer": "landuse",
      filter: kind("pedestrian"),
      paint: { "fill-color": "#143c35" },
    },
    {
      id: "water",
      type: "fill",
      source: SOURCE,
      "source-layer": "water",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": WATER },
    },
    {
      id: "stream",
      type: "line",
      source: SOURCE,
      "source-layer": "water",
      filter: ["==", ["geometry-type"], "LineString"],
      paint: {
        "line-color": STREAM,
        "line-width": grow(9, 0.6, 13, 1.4, 16, 4),
      },
    },
    {
      id: "houses",
      type: "fill",
      source: SOURCE,
      "source-layer": "buildings",
      minzoom: 13.5,
      paint: { "fill-color": HOUSE, "fill-opacity": steady(13.5, 0, 14.5, 0.75) },
    },
  ];

  const round = { "line-cap": "round", "line-join": "round" } as const;
  const roads: LayerSpecification[] = [
    {
      id: "path",
      type: "line",
      source: SOURCE,
      "source-layer": "roads",
      minzoom: 14,
      filter: kind("path"),
      layout: round,
      paint: {
        "line-color": ROAD,
        "line-opacity": 0.6,
        "line-width": grow(14, 0.5, 17, 2),
        "line-dasharray": [2, 2],
      },
    },
    {
      id: "rail",
      type: "line",
      source: SOURCE,
      "source-layer": "roads",
      minzoom: 10,
      filter: kind("rail"),
      paint: {
        "line-color": "#4a6f6a",
        "line-width": grow(10, 0.5, 15, 1.6),
        "line-dasharray": [5, 3],
      },
    },
    {
      id: "street-edge",
      type: "line",
      source: SOURCE,
      "source-layer": "roads",
      minzoom: 13,
      filter: kind("minor_road", "other"),
      layout: round,
      paint: {
        "line-color": ROAD_EDGE,
        "line-width": grow(13, 1.6, 15, 6, 17, 16, 19, 40),
      },
    },
    {
      id: "main-edge",
      type: "line",
      source: SOURCE,
      "source-layer": "roads",
      minzoom: 11,
      filter: kind("major_road", "highway"),
      layout: round,
      paint: {
        "line-color": ROAD_EDGE,
        "line-width": grow(11, 2.4, 13, 5, 15, 10, 17, 24, 19, 54),
      },
    },
    {
      id: "street",
      type: "line",
      source: SOURCE,
      "source-layer": "roads",
      minzoom: 11.5,
      filter: kind("minor_road", "other"),
      layout: round,
      paint: {
        "line-color": ROAD,
        "line-opacity": steady(11.5, 0, 12.5, 1),
        "line-width": grow(12, 0.5, 13, 0.9, 15, 4, 17, 12, 19, 34),
      },
    },
    {
      id: "main",
      type: "line",
      source: SOURCE,
      "source-layer": "roads",
      filter: kind("major_road", "highway"),
      layout: round,
      paint: {
        "line-color": MAIN_ROAD,
        "line-width": grow(7, 0.8, 10, 1.4, 13, 3, 15, 7.5, 17, 20, 19, 48),
      },
    },
  ];

  const borders: LayerSpecification[] = [
    {
      id: "province-line",
      type: "line",
      source: SOURCE,
      "source-layer": "boundaries",
      filter: all(kind("region"), ["==", ["get", "kind_detail"], "4"]),
      paint: {
        "line-color": "rgba(138, 232, 210, 0.3)",
        "line-width": 1,
        "line-dasharray": [3, 3],
      },
    },
  ];

  const text = {
    "text-color": NAME,
    "text-halo-color": HALO,
    "text-halo-width": 1.5,
  } as const;
  const place = (detail: string): FilterSpecification =>
    all(kind("locality"), ["==", ["get", "kind_detail"], detail], inArmenia);

  const names: LayerSpecification[] = [
    {
      id: "street-name",
      type: "symbol",
      source: SOURCE,
      "source-layer": "roads",
      minzoom: 14,
      filter: all(kind("minor_road", "other"), ["has", "name"], inArmenia),
      layout: {
        "symbol-placement": "line",
        "text-field": name,
        "text-font": REGULAR,
        "text-size": steady(14, 10.5, 17, 13),
        "text-letter-spacing": 0.02,
        "symbol-spacing": 320,
      },
      paint: { ...text, "text-color": QUIET_NAME },
    },
    {
      id: "main-name",
      type: "symbol",
      source: SOURCE,
      "source-layer": "roads",
      minzoom: 12.5,
      filter: all(kind("major_road", "highway"), ["has", "name"], inArmenia),
      layout: {
        "symbol-placement": "line",
        "text-field": name,
        "text-font": REGULAR,
        "text-size": steady(12.5, 10.5, 17, 14),
        "text-letter-spacing": 0.02,
        "symbol-spacing": 380,
      },
      paint: { ...text, "text-color": "#b4d6ce" },
    },
    {
      id: "water-name",
      type: "symbol",
      source: SOURCE,
      "source-layer": "water",
      filter: all(["==", ["geometry-type"], "Point"], ["has", "name"], inArmenia),
      layout: {
        "text-field": name,
        "text-font": ITALIC,
        "text-size": steady(7, 11, 12, 14),
        "text-letter-spacing": 0.06,
        "text-max-width": 7,
      },
      paint: { "text-color": "#7fb4dd", "text-halo-color": WATER, "text-halo-width": 1.2 },
    },
    {
      id: "quarter-name",
      type: "symbol",
      source: SOURCE,
      "source-layer": "places",
      minzoom: 12.5,
      filter: all(kind("neighbourhood"), inArmenia),
      layout: {
        "text-field": name,
        "text-font": REGULAR,
        "text-size": 11.5,
        "text-letter-spacing": 0.08,
        "text-max-width": 7,
      },
      paint: { ...text, "text-color": QUIET_NAME },
    },
    {
      id: "village-name",
      type: "symbol",
      source: SOURCE,
      "source-layer": "places",
      minzoom: 9.5,
      filter: place("village"),
      layout: {
        "text-field": name,
        "text-font": REGULAR,
        "text-size": steady(9.5, 10.5, 14, 13),
        "text-max-width": 7,
        "text-padding": 6,
      },
      paint: { ...text, "text-color": "#a9cbc3" },
    },
    {
      id: "town-name",
      type: "symbol",
      source: SOURCE,
      "source-layer": "places",
      filter: place("town"),
      layout: {
        "text-field": name,
        "text-font": MEDIUM,
        "text-size": steady(7, 11, 11, 13.5, 15, 17),
        "text-max-width": 7,
        "text-padding": 5,
        "symbol-sort-key": ["-", 20, ["coalesce", ["get", "population_rank"], 0]],
      },
      paint: text,
    },
    {
      id: "city-name",
      type: "symbol",
      source: SOURCE,
      "source-layer": "places",
      maxzoom: 13,
      filter: place("city"),
      layout: {
        "text-field": name,
        "text-font": MEDIUM,
        "text-size": steady(7, 13, 11, 17),
        "text-letter-spacing": 0.02,
        "symbol-sort-key": ["-", 20, ["coalesce", ["get", "population_rank"], 0]],
      },
      paint: { ...text, "text-halo-width": 1.8 },
    },
  ];

  /* What the page adds to the map: the chosen place and the outages. */
  const world = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ];
  const empty = { type: "FeatureCollection" as const, features: [] };

  const page: LayerSpecification[] = [
    // The rest of the country steps back behind the chosen place.
    {
      id: "elsewhere",
      type: "fill",
      source: "place",
      filter: ["==", ["get", "is"], "outside"],
      paint: { "fill-color": NIGHT, "fill-opacity": 0.58 },
    },
    // The map file ends at Armenia's border; beyond it there is only night.
    {
      id: "abroad",
      type: "fill",
      source: "abroad",
      paint: { "fill-color": NIGHT },
    },
    {
      id: "country-edge",
      type: "line",
      source: "abroad",
      paint: { "line-color": "rgba(63, 209, 180, 0.3)", "line-width": 2.5 },
    },
    {
      id: "district-edge",
      type: "line",
      source: "place",
      filter: ["==", ["get", "is"], "part"],
      paint: {
        "line-color": "rgba(184, 245, 230, 0.34)",
        "line-width": 1,
        "line-dasharray": [2, 2],
      },
    },
    {
      id: "place-edge",
      type: "line",
      source: "place",
      filter: ["==", ["get", "is"], "edge"],
      layout: { "line-join": "round" },
      paint: {
        "line-color": "rgba(184, 245, 230, 0.85)",
        "line-width": steady(7, 1.5, 12, 2.2),
      },
    },

    // A town or village a notice names whole.
    {
      id: "outage-area",
      type: "circle",
      source: "outages",
      filter: ["==", ["get", "is"], "area"],
      paint: {
        "circle-color": TONE,
        "circle-opacity": 0.16,
        "circle-radius": grow(7, 5, 10, 12, 13, 60, 15, 220),
        "circle-stroke-color": TONE,
        "circle-stroke-opacity": 0.7,
        "circle-stroke-width": 1.5,
      },
    },
    {
      id: "outage-glow",
      type: "line",
      source: "outages",
      filter: ["==", ["get", "is"], "street"],
      layout: round,
      paint: {
        "line-color": TONE,
        "line-opacity": 0.3,
        "line-blur": steady(8, 3, 14, 7, 17, 12),
        "line-width": grow(8, 6, 12, 10, 15, 18, 17, 34),
      },
    },
    {
      id: "outage-street",
      type: "line",
      source: "outages",
      filter: ["==", ["get", "is"], "street"],
      layout: round,
      paint: {
        "line-color": TONE,
        // A street named without numbers is off along its whole length.
        "line-opacity": ["case", ["==", ["get", "whole"], 1], 1, 0.62],
        "line-width": grow(8, 1.8, 12, 2.6, 15, 5, 17, 11),
      },
    },
    {
      id: "outage-house",
      type: "circle",
      source: "outages",
      minzoom: 11,
      filter: ["==", ["get", "is"], "house"],
      paint: {
        "circle-color": TONE,
        "circle-radius": grow(11, 2, 14, 4, 17, 9),
        "circle-stroke-color": NIGHT,
        "circle-stroke-width": steady(11, 0.6, 15, 1.6),
      },
    },

    // The outage under the pointer, or the one that was asked for.
    {
      id: "lit-glow",
      type: "line",
      source: "outages",
      filter: NO_OUTAGE,
      layout: round,
      paint: {
        "line-color": TONE,
        "line-opacity": 0.55,
        "line-blur": steady(8, 4, 14, 9, 17, 14),
        "line-width": grow(8, 10, 12, 16, 15, 26, 17, 44),
      },
    },
    {
      id: "lit-street",
      type: "line",
      source: "outages",
      filter: NO_OUTAGE,
      layout: round,
      paint: {
        "line-color": "#fff",
        "line-width": grow(8, 1.2, 12, 1.6, 15, 2.4, 17, 4.5),
      },
    },
    {
      id: "lit-house",
      type: "circle",
      source: "outages",
      minzoom: 11,
      filter: NO_OUTAGE,
      paint: {
        "circle-color": "#fff",
        "circle-radius": grow(11, 2.6, 14, 5, 17, 10.5),
        "circle-stroke-color": TONE,
        "circle-stroke-width": steady(11, 1.5, 15, 3),
      },
    },

    {
      id: "district-name",
      type: "symbol",
      source: "place",
      maxzoom: 13.2,
      filter: ["==", ["get", "is"], "name"],
      layout: {
        "text-field": ["get", "name"],
        "text-font": MEDIUM,
        "text-size": steady(10, 11, 13, 14),
        "text-letter-spacing": 0.04,
        "text-max-width": 6,
        "text-allow-overlap": false,
      },
      paint: { ...text, "text-halo-width": 1.8 },
    },
  ];

  return {
    version: 8,
    glyphs: `${origin}/map/fonts/{fontstack}/{range}.pbf`,
    sources: {
      [SOURCE]: {
        type: "vector",
        url: `pmtiles://${origin}/map/armenia.pmtiles`,
        attribution: "",
      },
      place: { type: "geojson", data: empty },
      abroad: {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: { type: "Polygon", coordinates: [world, ...country.outer] },
        },
      },
      outages: { type: "geojson", data: empty },
    },
    layers: [...ground, ...roads, ...borders, ...names, ...page],
  };
}
