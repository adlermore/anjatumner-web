# anjatumner.am

Landing page for the iOS app **Anjatumner: Outage Alerts**, in Armenian (`/`), Russian (`/ru`) and
English (`/en`).

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui on Base UI ·
next-intl · Motion · react-hook-form + yup · react-hot-toast.

## Commands

| Command             | What it does                                 |
| ------------------- | -------------------------------------------- |
| `npm run dev`       | Start the dev server (http://localhost:3000) |
| `npm run build`     | Build for production                         |
| `npm run start`     | Serve the production build                   |
| `npm run typecheck` | Generate route types and run TypeScript      |
| `npm run lint`      | Run ESLint                                   |
| `npm run format`    | Format everything with Prettier              |

## Where things are

| Path                              | Contents                                                              |
| --------------------------------- | --------------------------------------------------------------------- |
| `messages/*.json`                 | Every text on the site, one file per language (`hy.json` is the base) |
| `src/app/[locale]/`               | Root layout (fonts, metadata, theme), the page, the 404 page          |
| `src/app/robots.ts`, `sitemap.ts` | Generated `robots.txt` and `sitemap.xml`                              |
| `src/components/hero/`            | First screen: the phone and its three-step story                      |
| `src/components/sections/`        | One file per page section, plus their interactive parts               |
| `src/components/site/`            | Header, footer, mobile download bar                                   |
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
- **Outage list.** The rows are example data from `src/lib/site.ts`; the page says so.
- **Legal pages.** `/support`, `/privacy` and `/terms` are served by the existing app server, and
  the footer links to them. They are registered in App Store Connect, so their addresses must keep
  working.
- **Share images.** `public/og/og-*.png` are static pictures. Redraw them if the headline changes.
