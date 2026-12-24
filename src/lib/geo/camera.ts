import {
  COUNTRY_OUTLINE,
  COUNTRY_OUTLINE_HOLES,
  DISTRICT_SHAPES,
  MAP_PROJECTION,
  MAP_VIEWS,
  PROVINCE_SHAPES,
  REGION_VIEWS,
  type MapShape,
  type MapView,
} from "./armenia";

/**
 * The bridge between the two maps. The drawing of the country (armenia.ts) is
 * in its own flat coordinates; the street map is in longitude and latitude.
 * Everything here turns the first into the second, so the street map opens on
 * exactly the place the drawing has just zoomed in to.
 */

export type LonLat = [lon: number, lat: number];
/** west, south, east, north. */
export type Bounds = [number, number, number, number];

export const toLonLat = ([x, y]: readonly [number, number]): LonLat => [
  MAP_PROJECTION.west + x / MAP_PROJECTION.perLon,
  MAP_PROJECTION.north - y / MAP_PROJECTION.perLat,
];

/** The piece of the earth a view of the drawing shows. */
export function boundsOfView([x, y, width, height]: MapView): Bounds {
  const [west, north] = toLonLat([x, y]);
  const [east, south] = toLonLat([x + width, y + height]);
  return [west, south, east, north];
}

/** The view the drawing shows for a place; all of Armenia for none. */
export const viewOf = (scope: string | null): MapView =>
  scope === null ? MAP_VIEWS.country : (REGION_VIEWS[scope] ?? MAP_VIEWS.country);

export const boundsOf = (scope: string | null): Bounds => boundsOfView(viewOf(scope));

/** As far as the street map lets itself be dragged: Armenia and a margin. */
export const MAP_LIMITS: Bounds = (() => {
  const [west, south, east, north] = boundsOfView(MAP_VIEWS.country);
  return [west - 1.6, south - 1.3, east + 1.6, north + 1.3];
})();

/* ------------------------------------------------------------------ shapes */

export type Rings = { outer: LonLat[][]; holes: LonLat[][] };

/** An SVG path of closed rings ("M… Z M… Z") as rings of longitude and latitude. */
function ringsOfPath(d: string, holes: readonly number[] = []): Rings {
  const rings: Rings = { outer: [], holes: [] };
  d.split("Z").forEach((part, index) => {
    const numbers = part.replace("M", "").trim().split(/\s+/).map(Number);
    if (numbers.length < 6) return;
    const ring: LonLat[] = [];
    for (let i = 0; i + 1 < numbers.length; i += 2)
      ring.push(toLonLat([numbers[i], numbers[i + 1]]));
    ring.push(ring[0]);
    (holes.includes(index) ? rings.holes : rings.outer).push(ring);
  });
  return rings;
}

const ringsOfShape = (shape: MapShape): Rings => ringsOfPath(shape.d, shape.holes);

const shapeOf = (id: string): MapShape | undefined =>
  DISTRICT_SHAPES.find((shape) => shape.id === id) ??
  PROVINCE_SHAPES.find((shape) => shape.id === id);

const cache = new Map<string, Rings>();

/** The border of a province, of Yerevan or of one of its districts. */
export function ringsOf(scope: string): Rings {
  let rings = cache.get(scope);
  if (!rings) {
    const shape = shapeOf(scope);
    rings = shape ? ringsOfShape(shape) : { outer: [], holes: [] };
    cache.set(scope, rings);
  }
  return rings;
}

/** The border of the country. */
export function countryRings(): Rings {
  let rings = cache.get("");
  if (!rings) {
    rings = ringsOfPath(COUNTRY_OUTLINE, COUNTRY_OUTLINE_HOLES);
    cache.set("", rings);
  }
  return rings;
}

/** Where the name of a district fits on the street map. */
export const districtPoints = (): { id: string; at: LonLat }[] =>
  DISTRICT_SHAPES.map((shape) => ({ id: shape.id, at: toLonLat(shape.at) }));
