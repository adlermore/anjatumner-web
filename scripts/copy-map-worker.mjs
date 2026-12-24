/**
 * Copies the map library's worker next to the map's other files
 * (`public/map/`). The library starts its worker from a file of its own, and
 * a bundled page has no such file beside it. Runs before `npm run dev` and
 * `npm run build`, so the worker always matches the installed library.
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(ROOT, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs");
const to = join(ROOT, "public", "map", "maplibre-gl-worker.mjs");

mkdirSync(dirname(to), { recursive: true });
copyFileSync(from, to);
console.log("map worker copied to public/map/");
