/**
 * Draws the social preview pictures (public/og/og-{hy,ru,en}.png, 1200 × 630).
 *
 *   node scripts/make-og.mjs
 *
 * Needs Google Chrome and a network connection (the fonts come from Google
 * Fonts). Set CHROME to the browser's path if it is not in the usual place.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const TEXTS = {
  hy: {
    lines: ["Հոսանք, ջուր, գազ։", "Իմացեք <mark>նախապես</mark>։"],
    sub: "Անջատումներ ամբողջ Հայաստանում · App Store",
    size: 60,
  },
  ru: {
    lines: ["Свет, вода, газ.", "Узнайте <mark>заранее</mark>."],
    sub: "Отключения по всей Армении · App Store",
    size: 76,
  },
  en: {
    lines: ["Power, water, gas.", "Know <mark>before</mark>", "it goes off."],
    sub: "Outages across Armenia · App Store",
    size: 70,
  },
};

const ARCH =
  "M150 8C168 8 181 21 192 39L296 154C300 159 298 166 290 166H246C234 166 225 160 219 149L176 82C168 68 160 60 150 60C140 60 132 68 124 82L81 149C75 160 66 166 54 166H10C2 166 0 159 4 154L108 39C119 21 132 8 150 8Z";

const GLYPHS = {
  bolt: "M13.5 2 5 13.5h5.2L9.5 22 19 10h-5.6z",
  drop: "M12 2.5S5.5 9.6 5.5 14.4a6.5 6.5 0 0 0 13 0C18.5 9.6 12 2.5 12 2.5zm-2.6 12a.9.9 0 0 1 1.8 0 1.7 1.7 0 0 0 1.7 1.7.9.9 0 0 1 0 1.8 3.5 3.5 0 0 1-3.5-3.5z",
  flame:
    "M12.6 2s.9 3.2-1.4 5.9C9 10.5 6 12 6 15.6A6 6 0 0 0 12 22a6 6 0 0 0 6-6.2c0-2.3-1.1-4.1-2.1-5.3-.3 1.4-1 2.2-1.9 2.7C14.6 9.8 14.3 5 12.6 2zM12 19.5a2.6 2.6 0 0 1-2.6-2.7c0-1.5 1.3-2.3 2.2-3.6.5 1.5 3 2.1 3 3.8A2.6 2.6 0 0 1 12 19.5z",
};

const tile = (name, style) =>
  `<div class="tile ${name}" style="${style}"><svg viewBox="0 0 24 24"><path d="${GLYPHS[name]}"/></svg></div>`;

function page(locale) {
  const { lines, sub, size } = TEXTS[locale];
  return `<!doctype html>
<html lang="${locale}">
<meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@600&family=Montserrat:wght@800&family=Noto+Sans+Armenian:wght@600;800&display=block" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  body {
    position: relative;
    color: #fff;
    background:
      radial-gradient(520px 420px at 82% 46%, #1d9480 0%, transparent 70%),
      radial-gradient(700px 500px at 0% 0%, #0f6a5c 0%, transparent 70%),
      linear-gradient(120deg, #0b4a41 0%, #072a25 45%, #0a3f37 100%);
  }
  .mark { position: absolute; left: 668px; top: 110px; width: 620px; opacity: 0.13; }
  .brand { position: absolute; left: 72px; top: 64px; display: flex; align-items: center; gap: 18px;
    font: 800 33px/1 Montserrat, sans-serif; letter-spacing: -0.01em; }
  .brand svg { width: 64px; height: 64px; }
  .brand i { color: #fec341; font-style: normal; }
  .text { position: absolute; left: 72px; bottom: 68px; }
  h1 { font: 800 ${size}px/1.14 Montserrat, "Noto Sans Armenian", sans-serif; letter-spacing: -0.02em; white-space: nowrap; }
  mark { background: #fec341; color: #10302b; padding: 0 0.16em 0.04em; border-radius: 0.2em; }
  p { margin-top: 30px; font: 600 25px/1.2 Manrope, "Noto Sans Armenian", sans-serif; color: #d3e6e1; }
  .tile { position: absolute; width: 138px; height: 138px; border-radius: 38px; display: grid; place-items: center;
    box-shadow: 0 30px 60px -20px rgba(0, 0, 0, 0.55); }
  .tile svg { width: 58px; height: 58px; }
  .bolt { background: #fff1cc; } .bolt path { fill: #c98a00; }
  .drop { background: #dcebff; } .drop path { fill: #1f6feb; }
  .flame { background: #ffe3d3; } .flame path { fill: #e0562a; }
</style>
<svg class="mark" viewBox="0 0 300 174"><path d="${ARCH}" fill="#fff"/><circle cx="150" cy="126" r="28" fill="#fff"/></svg>
<div class="brand">
  <svg viewBox="0 0 300 300"><rect width="300" height="300" rx="64" fill="#078070"/><g transform="translate(21 76) scale(0.86)"><path d="${ARCH}" fill="#fff"/><circle cx="150" cy="126" r="28" fill="#fec341"/></g></svg>
  <span>anjatumner<i>.am</i></span>
</div>
${tile("bolt", "left: 830px; top: 126px; transform: rotate(8deg)")}
${tile("drop", "left: 980px; top: 302px; transform: rotate(-7deg)")}
${tile("flame", "left: 860px; top: 440px; transform: rotate(6deg)")}
<div class="text">
  <h1>${lines.join("<br>")}</h1>
  <p>${sub}</p>
</div>
</html>`;
}

const chrome = [
  process.env.CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((path) => path && existsSync(path));
if (!chrome) {
  throw new Error("Google Chrome was not found. Set CHROME to its path.");
}

const work = mkdtempSync(join(tmpdir(), "og-"));
try {
  for (const locale of Object.keys(TEXTS)) {
    const html = join(work, `${locale}.html`);
    const png = join(ROOT, "public", "og", `og-${locale}.png`);
    writeFileSync(html, page(locale));
    execFileSync(
      chrome,
      [
        "--headless=new",
        "--hide-scrollbars",
        "--force-device-scale-factor=1",
        "--window-size=1200,630",
        "--virtual-time-budget=8000",
        `--user-data-dir=${join(work, "profile")}`,
        `--screenshot=${png}`,
        pathToFileURL(html).href,
      ],
      { stdio: "ignore" },
    );
    console.log(`wrote ${png}`);
  }
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 5 });
}
