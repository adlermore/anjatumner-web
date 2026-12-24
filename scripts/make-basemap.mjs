/**
 * Builds the street map the outage page draws under its highlighted streets:
 * `public/map/armenia.pmtiles` (every street of Armenia in one file, which
 * the browser reads in pieces) and the fonts of its labels
 * (`public/map/fonts/`).
 *
 *   node scripts/make-basemap.mjs
 *
 * The map is cut out of the daily Protomaps build of OpenStreetMap, so
 * running this again brings newer streets. Only what the page draws is kept:
 * the layers and name languages in KEEP below. It takes a few minutes and
 * downloads about 60 MB.
 *
 * Map data © OpenStreetMap contributors (ODbL). Tiles: Protomaps basemap.
 * Fonts: Noto Sans (SIL Open Font License), as packaged by Protomaps.
 */
import { createHash } from "node:crypto";
import { mkdirSync, openSync, readFileSync, readSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";

import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { FetchSource, findTile, PMTiles, SharedPromiseCache, zxyToTileId } from "pmtiles";
import vtpbf from "vt-pbf";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TARGET = join(ROOT, "public", "map");

/** Streets are complete from zoom 14; the browser enlarges that for closer views. */
const MAX_ZOOM = 14;
/** How far past the border the map goes, so a border town has its surroundings. */
const MARGIN_KM = 3;

/** The layers the page draws, and what it reads from each feature. */
const KEEP = {
  earth: ["kind"],
  water: ["kind", "name", "name:ru", "name:en", "min_zoom"],
  landuse: ["kind"],
  roads: ["kind", "kind_detail", "name", "name:ru", "name:en", "ref", "min_zoom", "is_tunnel"],
  buildings: ["kind"],
  places: [
    "kind",
    "kind_detail",
    "name",
    "name:ru",
    "name:en",
    "min_zoom",
    "population_rank",
    "capital",
  ],
  boundaries: ["kind", "kind_detail", "min_zoom"],
};
const LANDUSE = new Set([
  "residential",
  "industrial",
  "park",
  "forest",
  "wood",
  "cemetery",
  "garden",
  "pedestrian",
  "pitch",
  "recreation_ground",
  "stadium",
  "zoo",
  "aerodrome",
  "nature_reserve",
  "national_park",
  "protected_area",
]);

/* ------------------------------------------------------------- which tiles
   Every tile that touches Armenia or lies within the margin of its border. */
const outline = JSON.parse(readFileSync(join(ROOT, "scripts", "geo", "outline.geojson"), "utf8"));
const geometry = (outline.features?.[0] ?? { geometry: outline.geometries[0] }).geometry;
const rings = (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates).map(
  (polygon) => polygon[0],
);

function inside(lon, lat) {
  let within = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
        within = !within;
      }
    }
  }
  return within;
}

const tileX = (lon, z) => ((lon + 180) / 360) * 2 ** z;
function tileY(lat, z) {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z;
}
const lonOf = (x, z) => (x / 2 ** z) * 360 - 180;
const latOf = (y, z) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * 180) / Math.PI;

const all = rings.flat();
const west = Math.min(...all.map(([lon]) => lon));
const east = Math.max(...all.map(([lon]) => lon));
const south = Math.min(...all.map(([, lat]) => lat));
const north = Math.max(...all.map(([, lat]) => lat));
const dLat = MARGIN_KM / 111;
const dLon = dLat / Math.cos((((south + north) / 2) * Math.PI) / 180);

/** The border as points a few hundred metres apart. */
const border = [];
for (const ring of rings) {
  for (let i = 0; i < ring.length - 1; i++) {
    const [[x0, y0], [x1, y1]] = [ring[i], ring[i + 1]];
    const steps = Math.max(1, Math.ceil(Math.hypot((x1 - x0) * 85, (y1 - y0) * 111) / 0.4));
    for (let step = 0; step < steps; step++) {
      border.push([x0 + ((x1 - x0) * step) / steps, y0 + ((y1 - y0) * step) / steps]);
    }
  }
}

function tilesAt(z) {
  const wanted = new Set();
  const [x0, x1] = [Math.floor(tileX(west - dLon, z)), Math.floor(tileX(east + dLon, z))];
  const [y0, y1] = [Math.floor(tileY(north + dLat, z)), Math.floor(tileY(south - dLat, z))];
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      // A tile is far smaller than the country from zoom 9: its centre says enough.
      if (z < 9 || inside(lonOf(x + 0.5, z), latOf(y + 0.5, z))) wanted.add(`${x}/${y}`);
    }
  }
  for (const [lon, lat] of border) {
    const [bx0, bx1] = [Math.floor(tileX(lon - dLon, z)), Math.floor(tileX(lon + dLon, z))];
    const [by0, by1] = [Math.floor(tileY(lat + dLat, z)), Math.floor(tileY(lat - dLat, z))];
    for (let x = bx0; x <= bx1; x++) for (let y = by0; y <= by1; y++) wanted.add(`${x}/${y}`);
  }
  return [...wanted].map((key) => key.split("/").map(Number));
}

/* ------------------------------------------------------------- the source */
const builds = await (await fetch("https://build-metadata.protomaps.dev/builds.json")).json();
const build = builds
  .map((entry) => entry.key)
  .sort()
  .at(-1);
const url = `https://build.protomaps.com/${build}`;
console.log(`cutting Armenia out of ${build} …`);

const planet = new PMTiles(new FetchSource(url), new SharedPromiseCache(4000));
const header = await planet.getHeader();

const ids = [];
for (let z = 0; z <= MAX_ZOOM; z++) {
  for (const [x, y] of tilesAt(z)) ids.push(zxyToTileId(z, x, y));
}
ids.sort((a, b) => a - b);

/** Where each wanted tile is in the big file: tile id → { offset, length }. */
const where = new Map();
async function lookup(offset, length, wanted) {
  const directory = await planet.cache.getDirectory(planet.source, offset, length, header);
  const deeper = new Map();
  for (const id of wanted) {
    const entry = findTile(directory, id);
    if (!entry) continue;
    if (entry.runLength > 0) {
      where.set(id, { offset: entry.offset, length: entry.length });
    } else {
      const key = `${entry.offset}:${entry.length}`;
      if (!deeper.has(key)) deeper.set(key, []);
      deeper.get(key).push(id);
    }
  }
  for (const [key, leafIds] of deeper) {
    const [leafOffset, leafLength] = key.split(":").map(Number);
    await lookup(header.leafDirectoryOffset + leafOffset, leafLength, leafIds);
  }
}
await lookup(header.rootDirectoryOffset, header.rootDirectoryLength, ids);
console.log(`${where.size} tiles of ${ids.length} asked for exist`);

/* --------------------------------------------------------------- download
   Tiles that lie close together in the big file are fetched in one request. */
const pieces = [
  ...new Map([...where.values()].map((piece) => [piece.offset, piece.length])).entries(),
]
  .map(([offset, length]) => ({ offset, length }))
  .sort((a, b) => a.offset - b.offset);

const requests = [];
for (const piece of pieces) {
  const last = requests.at(-1);
  if (
    last &&
    piece.offset - last.end < 400_000 &&
    piece.offset + piece.length - last.start < 24e6
  ) {
    last.end = piece.offset + piece.length;
    last.pieces.push(piece);
  } else {
    requests.push({ start: piece.offset, end: piece.offset + piece.length, pieces: [piece] });
  }
}
console.log(`${pieces.length} different tiles in ${requests.length} requests`);

async function download(start, end) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          range: `bytes=${header.tileDataOffset + start}-${header.tileDataOffset + end - 1}`,
        },
      });
      if (response.status !== 206) throw new Error(`status ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
    }
  }
}

/* -------------------------------------------------------------- slimming */
function slim(bytes) {
  const tile = new VectorTile(new PbfReader(bytes));
  const layers = {};
  for (const [name, keys] of Object.entries(KEEP)) {
    const layer = tile.layers[name];
    if (!layer) continue;
    const features = [];
    for (let i = 0; i < layer.length; i++) {
      const feature = layer.feature(i);
      if (name === "landuse" && !LANDUSE.has(feature.properties.kind)) continue;
      const properties = {};
      for (const key of keys) {
        if (feature.properties[key] !== undefined) properties[key] = feature.properties[key];
      }
      features.push({ type: feature.type, properties, loadGeometry: () => feature.loadGeometry() });
    }
    if (features.length === 0) continue;
    layers[name] = {
      version: layer.version,
      name,
      extent: layer.extent,
      length: features.length,
      feature: (i) => features[i],
    };
  }
  return vtpbf.fromVectorTileJs({ layers });
}

/** Source offset → the tile as it goes into the new file. */
const contents = new Map();
let fetched = 0;
let next = 0;
async function worker() {
  while (next < requests.length) {
    const request = requests[next++];
    const data = await download(request.start, request.end);
    for (const piece of request.pieces) {
      const raw = data.subarray(
        piece.offset - request.start,
        piece.offset - request.start + piece.length,
      );
      contents.set(piece.offset, gzipSync(slim(gunzipSync(raw)), { level: 9 }));
    }
    fetched += data.length;
    process.stdout.write(`\r${(fetched / 1e6).toFixed(0)} MB`);
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
process.stdout.write("\n");

/* ------------------------------------------------------------- the archive
   PMTiles v3: a 127-byte header, the root directory, metadata, leaf
   directories and the tiles, ordered by tile id. Identical tiles are stored
   once. */
const tileChunks = [];
const placed = new Map();
let tileBytes = 0;
const entries = [];
for (const id of [...where.keys()].sort((a, b) => a - b)) {
  const tile = contents.get(where.get(id).offset);
  const hash = createHash("sha1").update(tile).digest("hex");
  let spot = placed.get(hash);
  if (!spot) {
    spot = { offset: tileBytes, length: tile.length };
    placed.set(hash, spot);
    tileChunks.push(tile);
    tileBytes += tile.length;
  }
  const last = entries.at(-1);
  if (last && last.offset === spot.offset && last.tileId + last.runLength === id) {
    last.runLength += 1;
  } else {
    entries.push({ tileId: id, offset: spot.offset, length: spot.length, runLength: 1 });
  }
}

function varint(bytes, value) {
  let rest = value;
  while (rest >= 0x80) {
    bytes.push((rest % 0x80) | 0x80);
    rest = Math.floor(rest / 0x80);
  }
  bytes.push(rest);
}

function directory(list) {
  const bytes = [];
  varint(bytes, list.length);
  let previous = 0;
  for (const entry of list) {
    varint(bytes, entry.tileId - previous);
    previous = entry.tileId;
  }
  for (const entry of list) varint(bytes, entry.runLength);
  for (const entry of list) varint(bytes, entry.length);
  list.forEach((entry, index) => {
    const follows = index > 0 && entry.offset === list[index - 1].offset + list[index - 1].length;
    varint(bytes, follows ? 0 : entry.offset + 1);
  });
  return gzipSync(Buffer.from(bytes), { level: 9 });
}

const HEADER = 127;
const ROOT_ROOM = 16384 - HEADER;
let root = directory(entries);
let leaves = Buffer.alloc(0);
for (let size = 4096; root.length > ROOT_ROOM; size *= 2) {
  const parts = [];
  const pointers = [];
  let offset = 0;
  for (let i = 0; i < entries.length; i += size) {
    const part = directory(entries.slice(i, i + size));
    pointers.push({ tileId: entries[i].tileId, offset, length: part.length, runLength: 0 });
    parts.push(part);
    offset += part.length;
  }
  leaves = Buffer.concat(parts);
  root = directory(pointers);
}

const sourceMetadata = await planet.getMetadata();
const metadata = gzipSync(
  Buffer.from(
    JSON.stringify({
      ...sourceMetadata,
      name: "Armenia street map",
      description: `Armenia, cut from the Protomaps basemap build ${build}. © OpenStreetMap contributors`,
      vector_layers: (sourceMetadata.vector_layers ?? []).filter((layer) => layer.id in KEEP),
    }),
  ),
);

const head = Buffer.alloc(HEADER);
const u64 = (value, at) => {
  head.writeUInt32LE(value % 2 ** 32, at);
  head.writeUInt32LE(Math.floor(value / 2 ** 32), at + 4);
};
const e7 = (degrees, at) => head.writeInt32LE(Math.round(degrees * 1e7), at);
head.write("PMTiles", 0, "latin1");
head.writeUInt8(3, 7);
u64(HEADER, 8);
u64(root.length, 16);
u64(HEADER + root.length, 24);
u64(metadata.length, 32);
u64(HEADER + root.length + metadata.length, 40);
u64(leaves.length, 48);
u64(HEADER + root.length + metadata.length + leaves.length, 56);
u64(tileBytes, 64);
u64(
  entries.reduce((sum, entry) => sum + entry.runLength, 0),
  72,
);
u64(entries.length, 80);
u64(tileChunks.length, 88);
head.writeUInt8(1, 96); // clustered: tiles are in the order of their ids
head.writeUInt8(2, 97); // directories are gzipped
head.writeUInt8(2, 98); // tiles are gzipped
head.writeUInt8(1, 99); // vector tiles
head.writeUInt8(0, 100);
head.writeUInt8(MAX_ZOOM, 101);
e7(west - dLon, 102);
e7(south - dLat, 106);
e7(east + dLon, 110);
e7(north + dLat, 114);
head.writeUInt8(7, 118);
e7((west + east) / 2, 119);
e7((south + north) / 2, 123);

mkdirSync(TARGET, { recursive: true });
const archive = join(TARGET, "armenia.pmtiles");
writeFileSync(archive, Buffer.concat([head, root, metadata, leaves, ...tileChunks]));
console.log(
  `wrote ${archive}: ${entries.length} entries, ${tileChunks.length} tiles, ${(statSync(archive).size / 1e6).toFixed(1)} MB`,
);

/* ------------------------------------------------------------------ check
   Read the new file back the way the browser will. */
const file = openSync(archive, "r");
const written = new PMTiles({
  getKey: () => archive,
  getBytes: async (offset, length) => {
    const buffer = Buffer.alloc(length);
    const read = readSync(file, buffer, 0, length, offset);
    return { data: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + read) };
  },
});
for (const [z, lon, lat] of [
  [6, 44.5, 40.2],
  [10, 44.51, 40.18],
  [14, 44.5152, 40.1811],
  [14, 43.8453, 40.7894],
  [14, 46.4067, 39.2076],
]) {
  const tile = await written.getZxy(z, Math.floor(tileX(lon, z)), Math.floor(tileY(lat, z)));
  if (!tile) throw new Error(`the new file has no tile at zoom ${z} for ${lon}, ${lat}`);
  const layers = new VectorTile(new PbfReader(new Uint8Array(tile.data))).layers;
  console.log(
    `  z${z} ${lon},${lat}: ${Object.entries(layers)
      .map(([name, layer]) => `${name} ${layer.length}`)
      .join(", ")}`,
  );
}

/* ------------------------------------------------------------------ the fonts
   Only the letters the labels use: Latin and its marks, Cyrillic, Armenian,
   punctuation. A letter outside these the map draws with the visitor's own
   font, and warns about it in the console. */
const FONTS = ["Noto Sans Regular", "Noto Sans Medium", "Noto Sans Italic"];
const RANGES = [
  "0-255",
  "256-511",
  "512-767",
  "768-1023",
  "1024-1279",
  "1280-1535",
  "8192-8447",
  "64256-64511",
];

for (const font of FONTS) {
  mkdirSync(join(TARGET, "fonts", font), { recursive: true });
  for (const range of RANGES) {
    const source = `https://protomaps.github.io/basemaps-assets/fonts/${encodeURIComponent(font)}/${range}.pbf`;
    const response = await fetch(source);
    if (!response.ok) throw new Error(`${source}: ${response.status}`);
    writeFileSync(
      join(TARGET, "fonts", font, `${range}.pbf`),
      Buffer.from(await response.arrayBuffer()),
    );
  }
  console.log(`fonts: ${font}`);
}
