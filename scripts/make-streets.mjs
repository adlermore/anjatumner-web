/**
 * Builds the street index of the outage map: for each of the 22 places, the
 * named streets with their lines and the houses with their points
 * (`public/map/streets/<place>.json`). The page reads one file when a place
 * is opened and finds in it the streets an outage notice names.
 *
 *   node scripts/make-streets.mjs          # uses the downloads kept in scripts/geo/.cache
 *   node scripts/make-streets.mjs --fresh  # asks OpenStreetMap again
 *
 * Source: OpenStreetMap through the Overpass API, © OpenStreetMap
 * contributors (ODbL). The outlines of the places are the ones the map is
 * drawn from (scripts/geo/).
 *
 * The format of a file (short on purpose, it is read by `street-index.ts`):
 *
 *   places   [name, kind, lon, lat, otherNames[]]      towns and villages of a province
 *   streets  [name, place, lines[], otherNames[]]      `place` is an index into places, or -1
 *   houses   [street, place, numbers, points]          numbers joined by "|", in the order of the points
 *
 * Lines and points are encoded polylines (precision 5, latitude first).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(ROOT, "scripts", "geo", ".cache");
const TARGET = join(ROOT, "public", "map", "streets");
const FRESH = process.argv.includes("--fresh");

/* ------------------------------------------------------------- OpenStreetMap */
const AREA = 'area["ISO3166-1"="AM"][admin_level=2]->.am;';
const QUERIES = {
  streets: `[out:json][timeout:500];${AREA}way(area.am)["highway"]["name"];out tags geom;`,
  places: `[out:json][timeout:300];${AREA}node(area.am)["place"~"^(city|town|village|hamlet)$"];out;`,
  houses: `[out:json][timeout:500];${AREA}nwr(area.am)["addr:housenumber"]["addr:street"];out tags center;`,
};

async function osm(name) {
  const file = join(CACHE, `${name}.json`);
  if (!FRESH && existsSync(file)) return JSON.parse(readFileSync(file, "utf8")).elements;

  console.log(`asking OpenStreetMap for ${name} …`);
  const response = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "user-agent": "street-index-build/1.0" },
    body: new URLSearchParams({ data: QUERIES[name] }),
  });
  if (!response.ok) throw new Error(`Overpass answered ${response.status} for ${name}`);
  const text = await response.text();
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(file, text);
  return JSON.parse(text).elements;
}

/* ------------------------------------------------------------------ places
   The outlines are simplified, and a border often runs along a street, so a
   point close to an outline counts as inside it too. */
const read = (name) =>
  JSON.parse(readFileSync(join(ROOT, "scripts", "geo", `${name}.geojson`), "utf8")).features;

const KM_PER_LAT = 111.2;
const KM_PER_LON = 85.2; // at 40° north

function outlineOf(feature, tolerance) {
  const polygons =
    feature.geometry.type === "Polygon"
      ? [feature.geometry.coordinates]
      : feature.geometry.coordinates;
  const points = polygons.flatMap((polygon) => polygon[0]);
  const padLon = tolerance / KM_PER_LON;
  const padLat = tolerance / KM_PER_LAT;
  return {
    id: feature.properties.id,
    polygons,
    tolerance,
    box: [
      Math.min(...points.map(([lon]) => lon)) - padLon,
      Math.min(...points.map(([, lat]) => lat)) - padLat,
      Math.max(...points.map(([lon]) => lon)) + padLon,
      Math.max(...points.map(([, lat]) => lat)) + padLat,
    ],
  };
}

function insideRing(lon, lat, ring) {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) within = !within;
  }
  return within;
}

/** Kilometres from a point to a line between two points. */
function kmToSegment(lon, lat, [ax, ay], [bx, by]) {
  const px = (lon - ax) * KM_PER_LON;
  const py = (lat - ay) * KM_PER_LAT;
  const dx = (bx - ax) * KM_PER_LON;
  const dy = (by - ay) * KM_PER_LAT;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / length));
  return Math.hypot(px - t * dx, py - t * dy);
}

function within(area, lon, lat) {
  const [w, s, e, n] = area.box;
  if (lon < w || lon > e || lat < s || lat > n) return false;
  for (const [outer, ...holes] of area.polygons) {
    if (insideRing(lon, lat, outer) && !holes.some((hole) => insideRing(lon, lat, hole))) {
      return true;
    }
    for (let i = 0; i < outer.length - 1; i++) {
      if (kmToSegment(lon, lat, outer[i], outer[i + 1]) <= area.tolerance) return true;
    }
  }
  return false;
}

const DISTRICTS = read("districts").map((feature) => outlineOf(feature, 0.07));
const PROVINCES = read("provinces")
  .filter((feature) => feature.properties.id !== "yerevan")
  .map((feature) => outlineOf(feature, 0.3));
const AREAS = [...DISTRICTS, ...PROVINCES];
const IS_DISTRICT = new Set(DISTRICTS.map((area) => area.id));

/** The ids of the places a point belongs to: usually one, two on a border. */
const areasOf = (lon, lat) => AREAS.filter((area) => within(area, lon, lat)).map((area) => area.id);

/* ------------------------------------------------------------------- names */
const HAS_ARMENIAN = /[\u0531-\u058F]/;
/** Single spaces, no invisible marks: OpenStreetMap has both in some names. */
const clean = (name) =>
  (name ?? "")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The Armenian name of an element first, then every other Armenian name it has. */
function namesOf(tags, main = "name") {
  const names = [tags[main], tags["name:hy"], tags.official_name, tags.alt_name, tags.old_name]
    .flatMap((value) => (value ?? "").split(";"))
    .map(clean)
    .filter((name) => HAS_ARMENIAN.test(name));
  return [...new Set(names)];
}

/* --------------------------------------------------------------- polylines */
function encode(points) {
  let text = "";
  let [prevLat, prevLon] = [0, 0];
  for (const [lon, lat] of points) {
    const [iLat, iLon] = [Math.round(lat * 1e5), Math.round(lon * 1e5)];
    for (let value of [iLat - prevLat, iLon - prevLon]) {
      value = value < 0 ? ~(value << 1) : value << 1;
      while (value >= 0x20) {
        text += String.fromCharCode((0x20 | (value & 0x1f)) + 63);
        value >>= 5;
      }
      text += String.fromCharCode(value + 63);
    }
    [prevLat, prevLon] = [iLat, iLon];
  }
  return text;
}

/** Joins lines that continue each other, so a street is a few lines and not fifty. */
function join_(lines) {
  const key = ([lon, lat]) => `${lon.toFixed(5)},${lat.toFixed(5)}`;
  const rest = lines.map((line) => [...line]);
  const joined = [];
  while (rest.length > 0) {
    let line = rest.pop();
    for (let grew = true; grew;) {
      grew = false;
      for (let i = 0; i < rest.length; i++) {
        const other = rest[i];
        const [head, tail] = [key(line[0]), key(line.at(-1))];
        const [otherHead, otherTail] = [key(other[0]), key(other.at(-1))];
        if (tail === otherHead) line = [...line, ...other.slice(1)];
        else if (tail === otherTail) line = [...line, ...other.reverse().slice(1)];
        else if (head === otherTail) line = [...other, ...line.slice(1)];
        else if (head === otherHead) line = [...other.reverse(), ...line.slice(1)];
        else continue;
        rest.splice(i, 1);
        grew = true;
        break;
      }
    }
    joined.push(line);
  }
  return joined;
}

/* ------------------------------------------------------------------- build */
const [streetWays, placeNodes, addresses] = [
  await osm("streets"),
  await osm("places"),
  await osm("houses"),
];

/** place id → what goes into its file. */
const files = new Map(
  AREAS.map((area) => [area.id, { places: [], streets: new Map(), houses: new Map() }]),
);

/* ---- towns and villages, by province */
const WEIGHT = { city: 3, town: 2, village: 1, hamlet: 0.7 };
for (const node of placeNodes) {
  const names = namesOf(node.tags);
  if (names.length === 0) continue;
  for (const id of areasOf(node.lon, node.lat)) {
    if (IS_DISTRICT.has(id)) continue;
    files.get(id).places.push({ names, kind: node.tags.place, lon: node.lon, lat: node.lat });
  }
}
// The same order every time, so a rebuilt file differs only where the map does.
for (const file of files.values()) {
  file.places.sort((a, b) => a.names[0].localeCompare(b.names[0], "hy") || a.lon - b.lon);
}

/** The town or village a point of a province belongs to: the nearest, larger places reaching further. */
function nearestPlace(file, lon, lat) {
  let best = -1;
  let bestScore = Infinity;
  file.places.forEach((place, index) => {
    const km = Math.hypot((place.lon - lon) * KM_PER_LON, (place.lat - lat) * KM_PER_LAT);
    const score = km / WEIGHT[place.kind];
    if (score < bestScore) [best, bestScore] = [index, score];
  });
  return best;
}

/* ---- houses: what their own address says comes first */
const SKIP_NUMBER = /^(?:0+|-|\.)?$/;
for (const element of addresses) {
  const street = clean(element.tags["addr:street"]);
  const number = clean(element.tags["addr:housenumber"]).replace(/\s+/g, "").replaceAll("|", "/");
  if (!HAS_ARMENIAN.test(street) || SKIP_NUMBER.test(number) || number.length > 12) continue;
  const lon = element.lon ?? element.center?.lon;
  const lat = element.lat ?? element.center?.lat;
  if (lon === undefined) continue;

  const city = clean(element.tags["addr:city"]);
  for (const id of areasOf(lon, lat)) {
    const file = files.get(id);
    let place = -1;
    if (!IS_DISTRICT.has(id)) {
      place = file.places.findIndex((candidate) => candidate.names.includes(city));
      if (place === -1) place = nearestPlace(file, lon, lat);
    }
    const key = `${place}|${street}`;
    if (!file.houses.has(key)) file.houses.set(key, { street, place, items: [] });
    file.houses.get(key).items.push({ number, lon, lat });
  }
}

/* ---- streets: each way, cut where it leaves a place */
const SKIP_HIGHWAY = new Set(["construction", "proposed", "platform", "rest_area", "services"]);
for (const way of streetWays) {
  const names = namesOf(way.tags);
  if (names.length === 0 || SKIP_HIGHWAY.has(way.tags.highway)) continue;
  const points = way.geometry.map(({ lon, lat }) => [lon, lat]);
  const memberships = points.map(([lon, lat]) => areasOf(lon, lat));

  for (const id of new Set(memberships.flat())) {
    const file = files.get(id);
    // The stretches of the way that are in this place.
    const runs = [];
    let run = [];
    points.forEach((point, index) => {
      if (memberships[index].includes(id)) run.push(point);
      else if (run.length > 0) {
        runs.push(run);
        run = [];
      }
    });
    if (run.length > 0) runs.push(run);

    for (const line of runs) {
      if (line.length < 2) continue;
      const [midLon, midLat] = line[Math.floor(line.length / 2)];
      const place = IS_DISTRICT.has(id) ? -1 : nearestPlace(file, midLon, midLat);
      const key = `${place}|${names[0]}`;
      if (!file.streets.has(key)) {
        file.streets.set(key, { name: names[0], place, lines: [], others: new Set() });
      }
      const street = file.streets.get(key);
      street.lines.push(line);
      names.slice(1).forEach((name) => street.others.add(name));
    }
  }
}

/**
 * A building is often in OpenStreetMap several times under one number: itself,
 * its entrances, the shops in it. One point per number and spot is enough.
 */
function oncePerBuilding(items) {
  const kept = [];
  for (const item of items) {
    const same = kept.find(
      (other) =>
        other.number === item.number &&
        Math.abs(other.lon - item.lon) < 0.0007 &&
        Math.abs(other.lat - item.lat) < 0.0005,
    );
    if (same) {
      same.lon = (same.lon * same.count + item.lon) / (same.count + 1);
      same.lat = (same.lat * same.count + item.lat) / (same.count + 1);
      same.count += 1;
    } else {
      kept.push({ ...item, count: 1 });
    }
  }
  return kept;
}

/* ------------------------------------------------------------------ output */
mkdirSync(TARGET, { recursive: true });
let total = 0;
for (const [id, file] of files) {
  const byName = (a, b) => a[0].localeCompare(b[0], "hy") || a[1] - b[1];
  const data = {
    places: file.places.map((place) => [
      place.names[0],
      place.kind,
      Number(place.lon.toFixed(5)),
      Number(place.lat.toFixed(5)),
      place.names.slice(1),
    ]),
    streets: [...file.streets.values()]
      .map((street) => [
        street.name,
        street.place,
        join_(street.lines).map(encode),
        [...street.others].filter((name) => name !== street.name),
      ])
      .sort(byName),
    houses: [...file.houses.values()]
      .map((group) => {
        const items = oncePerBuilding(group.items).sort(
          (a, b) => a.number.localeCompare(b.number, "hy", { numeric: true }) || a.lon - b.lon,
        );
        return [
          group.street,
          group.place,
          items.map((item) => item.number).join("|"),
          encode(items.map((item) => [item.lon, item.lat])),
        ];
      })
      .sort(byName),
  };
  const text = JSON.stringify(data);
  writeFileSync(join(TARGET, `${id}.json`), text);
  total += text.length;
  console.log(
    `${id.padEnd(17)} ${String(data.places.length).padStart(4)} places ${String(data.streets.length).padStart(5)} streets ${String(
      file.houses.size,
    ).padStart(5)} streets with houses  ${(text.length / 1024).toFixed(0)} KB`,
  );
}
console.log(`wrote ${files.size} files, ${(total / 1e6).toFixed(2)} MB`);
