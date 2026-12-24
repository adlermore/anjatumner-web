/**
 * Turns the outlines in scripts/geo/ into the SVG paths of the outage map
 * (src/lib/geo/armenia.ts).
 *
 *   node scripts/make-map.mjs
 *
 * The outlines are © OpenStreetMap contributors (ODbL): the eleven
 * `admin_level=4` areas of Armenia, the twelve `admin_level=5` districts of
 * Yerevan and Lake Sevan. To fetch them again:
 *
 * 1. Ask the Overpass API (https://overpass-api.de/api/interpreter) for
 *
 *      [out:json][timeout:240];
 *      (rel(id:364077,364078,364079,364080,364081,364082,364083,364084,364086,
 *              364087,3917110,13404214,13404215,13404216,13404217,13404218,
 *              13404219,13404220,13404250,13404296,13404297,13404298,13404299);
 *       relation["natural"="water"]["name:en"~"Sevan"](39.9,44.8,40.8,45.8););
 *      out geom;
 *
 * 2. Turn the answer into GeoJSON with `osmtogeojson`, and give each area the
 *    app's id as its `id` property ("arabkir", "vayots_dzor" …).
 * 3. Simplify with mapshaper, 420 m for the country and 45 m for the city:
 *
 *      mapshaper provinces.geojson -simplify interval=420 keep-shapes -clean -o precision=0.0001
 *      mapshaper districts.geojson -simplify interval=45 keep-shapes -clean -o precision=0.00001
 *
 *    `outline.geojson` and `city.geojson` are the same two files after
 *    `-dissolve`: the country and the city as one shape each.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
function read(name) {
  const data = JSON.parse(readFileSync(join(ROOT, "scripts", "geo", `${name}.geojson`), "utf8"));
  // mapshaper writes a dissolved layer as bare geometries.
  return data.features ?? data.geometries.map((geometry) => ({ properties: {}, geometry }));
}

const provinces = read("provinces");
const districts = read("districts");
const lake = read("lake");
const outline = read("outline");
const city = read("city");

/* ------------------------------------------------------------- projection
   Armenia is small, so a flat map with one scale for longitude is enough. */
const polygonsOf = (feature) =>
  feature.geometry.type === "Polygon"
    ? [feature.geometry.coordinates]
    : feature.geometry.coordinates;

let west = Infinity;
let east = -Infinity;
let south = Infinity;
let north = -Infinity;
for (const feature of provinces) {
  for (const polygon of polygonsOf(feature)) {
    for (const [lon, lat] of polygon[0]) {
      west = Math.min(west, lon);
      east = Math.max(east, lon);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    }
  }
}
const squeeze = Math.cos((((south + north) / 2) * Math.PI) / 180);
const WIDTH = 1000;
const scale = WIDTH / ((east - west) * squeeze);
const project = ([lon, lat]) => [(lon - west) * squeeze * scale, (north - lat) * scale];
const HEIGHT = (north - south) * scale;

/* ------------------------------------------------------------------ paths */
const round = (value, digits) => Number(value.toFixed(digits));

function shape(feature, digits) {
  const polygons = polygonsOf(feature).map((polygon) => polygon.map((ring) => ring.map(project)));
  // Which of the path's rings are holes, counting the rings in the order they are written.
  const holes = [];
  let ringNumber = 0;
  for (const polygon of polygons) {
    polygon.forEach((_, i) => {
      if (i > 0) holes.push(ringNumber);
      ringNumber += 1;
    });
  }
  const d = polygons
    .flatMap((polygon) =>
      polygon.map(
        (ring) =>
          "M" +
          ring
            .slice(0, -1) // the last point repeats the first; Z closes the ring
            .map(([x, y]) => `${round(x, digits)} ${round(y, digits)}`)
            .join(" ") +
          "Z",
      ),
    )
    .join("");
  return { polygons, d, holes };
}

/* ------------------------------------------------------------ label point
   The point of a shape that is farthest from its edge: a count placed there
   never sits on a border, even in a bent or hollow shape. */
function distanceToSegment([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function inside([px, py], ring) {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) within = !within;
  }
  return within;
}

const ringArea = (ring) =>
  Math.abs(
    ring.reduce(
      (sum, [x, y], i) =>
        sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y,
      0,
    ),
  ) / 2;

function labelPoint(polygons, obstacles = []) {
  const [outer, ...holes] = polygons.reduce((a, b) => (ringArea(a[0]) > ringArea(b[0]) ? a : b));
  const edges = [outer, ...holes, ...obstacles];
  const xs = outer.map(([x]) => x);
  const ys = outer.map(([, y]) => y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const STEPS = 70;
  let best = [(x0 + x1) / 2, (y0 + y1) / 2];
  let bestDistance = -1;
  for (let i = 1; i < STEPS; i++) {
    for (let j = 1; j < STEPS; j++) {
      const point = [x0 + ((x1 - x0) * i) / STEPS, y0 + ((y1 - y0) * j) / STEPS];
      if (!inside(point, outer)) continue;
      if ([...holes, ...obstacles].some((ring) => inside(point, ring))) continue;
      let distance = Infinity;
      for (const ring of edges) {
        for (let k = 0; k < ring.length - 1 && distance > bestDistance; k++) {
          distance = Math.min(distance, distanceToSegment(point, ring[k], ring[k + 1]));
        }
      }
      if (distance > bestDistance) {
        bestDistance = distance;
        best = point;
      }
    }
  }
  return best;
}

/* ------------------------------------------------------------------ output */
const lakeShape = shape(lake[0], 1);
const lakeRing = lakeShape.polygons[0][0];

function regions(features, digits) {
  return features
    .map((feature) => {
      const { polygons, d, holes } = shape(feature, digits);
      const [x, y] = labelPoint(
        polygons,
        feature.properties.id === "gegharkunik" ? [lakeRing] : [],
      );
      return {
        id: feature.properties.id,
        at: [round(x, digits), round(y, digits)],
        d,
        ...(holes.length > 0 ? { holes } : {}),
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** A box around the points, padded, with the proportions of the whole map. */
function frame(features, padding) {
  const points = features.flatMap((feature) =>
    polygonsOf(feature).flatMap((polygon) => polygon[0].map(project)),
  );
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  let [x, y] = [Math.min(...xs), Math.min(...ys)];
  let [w, h] = [Math.max(...xs) - x, Math.max(...ys) - y];
  const ratio = WIDTH / HEIGHT;
  if (w / h > ratio) {
    y -= (w / ratio - h) / 2;
    h = w / ratio;
  } else {
    x -= (h * ratio - w) / 2;
    w = h * ratio;
  }
  return [x - w * padding, y - h * padding, w * (1 + 2 * padding), h * (1 + 2 * padding)].map((v) =>
    round(v, 2),
  );
}

/** The points' own box, padded: for a picture that has room of any shape. */
function box(features, padding) {
  const points = features.flatMap((feature) =>
    polygonsOf(feature).flatMap((polygon) => polygon[0].map(project)),
  );
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(...xs) - x, Math.max(...ys) - y];
  const pad = Math.max(w, h) * padding;
  return [x - pad, y - pad, w + 2 * pad, h + 2 * pad].map((v) => round(v, 2));
}

/** The view of each place alone: what the map shows when the place is chosen. */
const regionViews = {};
for (const feature of provinces) {
  if (feature.properties.id !== "yerevan")
    regionViews[feature.properties.id] = frame([feature], 0.05);
}
for (const feature of districts) regionViews[feature.properties.id] = frame([feature], 0.1);
regionViews.yerevan = frame(districts, 0.09);

const outlineShape = shape(outline[0], 1);

const data = {
  views: { country: frame(provinces, 0.035), yerevan: regionViews.yerevan },
  regionViews,
  projection: {
    west: round(west, 6),
    north: round(north, 6),
    perLon: round(squeeze * scale, 4),
    perLat: round(scale, 4),
  },
  outlineHoles: outlineShape.holes,
  cityBox: box(districts, 0.04),
  provinces: regions(provinces, 1),
  districts: regions(districts, 2),
  lake: lakeShape.d,
  lakeAt: labelPoint(lakeShape.polygons).map((value) => round(value, 1)),
  outline: outlineShape.d,
  city: shape(city[0], 2).d,
};

const file = `/**
 * The outage map: Armenia's ten provinces and Yerevan, and Yerevan's twelve
 * districts, as SVG paths in one coordinate system, so the camera can fly
 * from the country into any of them. \`MAP_PROJECTION\` turns the drawing's
 * points back into longitude and latitude, for the street map that takes over
 * once a place is open (see camera.ts).
 *
 * GENERATED by scripts/make-map.mjs. Do not edit by hand.
 * Outlines © OpenStreetMap contributors, ODbL.
 */

/** x, y, width, height of an SVG viewBox. */
export type MapView = readonly [number, number, number, number];

export type MapShape<Id extends string = string> = {
  id: Id;
  /** Where a label fits best: the point farthest from the shape's edge. */
  at: readonly [number, number];
  d: string;
  /** Which of the path's rings are holes: foreign land inside the place. */
  holes?: readonly number[];
};

export const MAP_VIEWS: { country: MapView; yerevan: MapView } = ${JSON.stringify(data.views)};

/** The view of each place alone: the ten provinces, Yerevan and its twelve districts. */
export const REGION_VIEWS: Readonly<Record<string, MapView>> = ${JSON.stringify(data.regionViews)};

/**
 * The drawing is a flat map: x = (longitude − west) × perLon,
 * y = (north − latitude) × perLat.
 */
export const MAP_PROJECTION = ${JSON.stringify(data.projection)};

/** Yerevan alone, closely framed: for its small picture in the corner of the country. */
export const CITY_BOX: MapView = ${JSON.stringify(data.cityBox)};

export const PROVINCE_SHAPES: readonly MapShape[] = ${JSON.stringify(data.provinces, null, 2)};

export const DISTRICT_SHAPES: readonly MapShape[] = ${JSON.stringify(data.districts, null, 2)};

/** Lake Sevan, and where its name fits. */
export const LAKE_SHAPE = ${JSON.stringify(data.lake)};
export const LAKE_AT: readonly [number, number] = ${JSON.stringify(data.lakeAt)};

/** The border of the whole country, and of Yerevan. */
export const COUNTRY_OUTLINE = ${JSON.stringify(data.outline)};
/** Which rings of the country's border are holes. */
export const COUNTRY_OUTLINE_HOLES: readonly number[] = ${JSON.stringify(data.outlineHoles)};
export const CITY_OUTLINE = ${JSON.stringify(data.city)};
`;

const target = join(ROOT, "src", "lib", "geo", "armenia.ts");
writeFileSync(target, file);
console.log(`wrote ${target} (${(file.length / 1024).toFixed(1)} KB)`);
console.log("views", data.views);
for (const region of [...data.provinces, ...data.districts])
  console.log(region.id, region.at.join(","));
