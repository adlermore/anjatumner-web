import { DISTRICTS, PROVINCES, type District, type RegionId, type Scope } from "./types";

/** Region ids use "_" (the app's ids); addresses use "-". */
export const scopeSlug = (scope: Scope): string => scope.replaceAll("_", "-");

const SCOPES: ReadonlySet<string> = new Set(["yerevan", ...DISTRICTS, ...PROVINCES]);

/** The scope an address segment names, or null when it names none. */
export function scopeFromSlug(slug: string | undefined): Scope | null {
  const id = slug?.replaceAll("-", "_");
  return id && SCOPES.has(id) ? (id as Scope) : null;
}

/** The address of every place that has its own page: Yerevan and the 22 places. */
export const SCOPE_SLUGS: readonly string[] = [...SCOPES].map((id) => scopeSlug(id as Scope));

const DISTRICT_SET: ReadonlySet<string> = new Set(DISTRICTS);

export const isDistrict = (id: string | null): id is District =>
  id !== null && DISTRICT_SET.has(id);

/** Whether the map should show the city: Yerevan or one of its districts is chosen. */
export const inYerevan = (scope: Scope | null): boolean => scope === "yerevan" || isDistrict(scope);

/** Whether an outage in `regionId` belongs to `scope`. */
export function inScope(regionId: RegionId | null, scope: Scope | null): boolean {
  if (scope === null) return true;
  if (scope === "yerevan") return isDistrict(regionId);
  return regionId === scope;
}

/** "kanaker_zeytun" → "kanakerZeytun": the key of a place name in the messages. */
export const regionKey = (id: Scope) =>
  id.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase()) as RegionKey;

type Camel<S extends string> = S extends `${infer Head}_${infer Tail}`
  ? `${Head}${Capitalize<Camel<Tail>>}`
  : S;
export type RegionKey = Camel<Scope>;
