# anjatumner.am

Website of the iOS app **Anjatumner: Outage Alerts**, in Armenian (`/`), Russian (`/ru`) and English
(`/en`): the landing page, and the live outage map at `/outages`.

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui on Base UI ·
next-intl · Motion · react-hook-form + yup · react-hot-toast.

## Commands

| Command                     | What it does                                                            |
| --------------------------- | ----------------------------------------------------------------------- |
| `npm run dev`               | Start the dev server (http://localhost:3000)                            |
| `npm run build`             | Build for production                                                    |
| `npm run start`             | Serve the production build                                              |
| `npm run typecheck`         | Generate route types and run TypeScript                                 |
| `npm run lint`              | Run ESLint                                                              |
| `npm run format`            | Format everything with Prettier                                         |
| `node scripts/make-og.mjs`  | Redraw the social preview pictures in `public/og/` (needs Chrome)       |
| `node scripts/make-map.mjs` | Rebuild the map's shapes (`src/lib/geo/armenia.ts`) from `scripts/geo/` |
| `npm run map:streets`       | Rebuild the street and house index (`public/map/streets/`)              |
| `npm run map:basemap`       | Rebuild the street map's file and fonts (`public/map/`)                 |

## Where things are

| Path                              | Contents                                                              |
| --------------------------------- | --------------------------------------------------------------------- |
| `messages/*.json`                 | Every text on the site, one file per language (`hy.json` is the base) |
| `src/app/[locale]/`               | Root layout (fonts, metadata, theme), the page, the 404 page          |
| `src/app/robots.ts`, `sitemap.ts` | Generated `robots.txt` and `sitemap.xml`                              |
| `src/components/hero/`            | First screen: the phone and its three-step story                      |
| `src/components/sections/`        | One file per page section, plus their interactive parts               |
| `src/components/site/`            | Header, footer, mobile download bar                                   |
| `src/app/[locale]/outages/`       | The outage map: all of Armenia, and one page per district or province |
| `src/app/api/outages/`            | The outage list as JSON, for pages that are already open              |
| `src/components/outages/`         | The map, the list, the filters and the details of one outage          |
| `src/lib/outages/`                | Reading the list, the rules of time, search, example data             |
| `src/lib/geo/`, `scripts/geo/`    | The map's shapes, its camera and street style; the boundaries         |
| `public/map/`                     | The street map: one map file, its fonts, the street index per place   |
| `src/components/ui/`              | shadcn/ui components, restyled for this site                          |
| `src/styles/*.css`                | Hand-written styles of the page sections                              |
| `src/app/globals.css`             | Design tokens (colours, fonts, radii) for Tailwind and shadcn         |
| `src/lib/site.ts`                 | Facts used across the page: store link, prices, example outages       |
| `src/i18n/`, `src/proxy.ts`       | Language routing (next-intl)                                          |

## Good to know

- **Texts.** Change them in `messages/`. Keep the same keys in all three files; TypeScript checks
  them against `hy.json`.
- **Class names.** A class in `src/styles` must not repeat a Tailwind utility name (`ring`,
  `sticky`, `hidden`…): utilities are in a later layer and win.
- **Support form.** There is no server endpoint yet, so the form opens the visitor's mail app with
  the letter written. The place to send it to an API instead is `buildSupportMailto` in
  `src/lib/support.ts`.
- **Outage list on the landing.** The rows are example data from `src/lib/site.ts`; the page says so.
- **Outage map (`/outages`).** It reads `GET /v1/outages` from the app's server (`src/lib/outages/feed.ts`)
  and keeps the answer for a minute. Two environment variables control it:
  - `OUTAGES_API_ORIGIN`: the server. Default: `https://anjatumner.am`.
  - `OUTAGES_SOURCE`: `live` or `demo`. Default: `demo` in `npm run dev`, `live` in a build.

  `demo` shows invented outages (`src/lib/outages/demo.ts`) and the page says "Example data". When
  the server gives no list, the page says the list is unavailable. It never shows an empty list as
  if there were no outages.

- **Rules shared with the app.** When an outage counts as running, overdue or over
  (`src/lib/outages/timing.ts`) and how street names are compared across alphabets
  (`src/lib/outages/search.ts`) follow the mobile app. Change them only together with it.
- **Addresses are never translated.** Outage addresses are shown in Armenian, as the companies
  publish them. Search text stays in the browser: it is never put in the page address.
- **The map.** Two maps share one card (`src/components/outages/armenia-map.tsx`). The first is a
  drawing of Armenia that counts outages per province and district. Choosing a place zooms the
  drawing in, and then the street map (`street-map.tsx`, MapLibre GL) takes over on the same piece
  of the earth, with the streets and houses of the outages in colour. The street map's code is
  fetched only when a place is opened.
- **Streets on the map.** The utilities publish streets in words, not coordinates.
  `src/lib/outages/streets.ts` reads a notice and looks its streets and house numbers up in the
  index of the notice's place (`public/map/streets/<place>.json`). It draws only what it is sure
  of: a name that fits two streets, or a street the index does not have, stays off the map and in
  the list, and the map says "3 of 4 on the map". A wrong street is worse than a missing one.
- **Map data.** Everything is OpenStreetMap (© OpenStreetMap contributors, ODbL) and is served by
  this site, so drawing the map tells no other company who is looking at it:
  - `public/map/armenia.pmtiles` (40 MB): the street map of Armenia, cut out of the free Protomaps
    build and slimmed by `scripts/make-basemap.mjs`. The browser reads it in pieces, so **the host
    must answer HTTP Range requests** for static files.
  - `public/map/fonts/`: the letters of the map's labels (Latin, Cyrillic, Armenian).
  - `public/map/streets/`: streets and houses per place, from `scripts/make-streets.mjs`.
  - `public/map/maplibre-gl-worker.mjs`: the map library's worker, copied from `node_modules` by
    `scripts/copy-map-worker.mjs` before `dev` and `build`. It is not in git.
  - `scripts/geo/`: the simplified boundaries; the header of `scripts/make-map.mjs` says how they
    were made.

  The map card credits OpenStreetMap and Protomaps, and that credit must stay. Rebuild the map
  file and the index together now and then: new streets and house numbers appear in OpenStreetMap
  all the time.

- **Legal pages.** `/support`, `/privacy` and `/terms` are served by the existing app server, and
  the footer links to them. They are registered in App Store Connect, so their addresses must keep
  working.
- **Share images.** `public/og/og-*.png` are static pictures. Redraw them if the headline changes.
