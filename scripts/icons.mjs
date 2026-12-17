// Renders the PNG app icons from public/icon.svg. Run: node scripts/icons.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// Uses the Playwright that is installed globally or in the project.
const { chromium } = createRequire(import.meta.url)('playwright');

const svg = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8');
// Maskable icons need the mark inside the 80% safe zone, on a full-bleed background.
const maskable = svg.replace('rx="112"', 'rx="0"').replace('<circle', '<g transform="translate(51 51) scale(0.8)"><circle').replace('</svg>', '</g></svg>');
const square = svg.replace('rx="112"', 'rx="0"');

const out = [
  ['icon-192.png', 192, svg],
  ['icon-512.png', 512, svg],
  ['icon-maskable-512.png', 512, maskable],
  ['apple-touch-icon.png', 180, square],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, source] of out) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${source}`);
  await page.screenshot({ path: new URL(`../public/${name}`, import.meta.url).pathname, omitBackground: true });
}
await browser.close();
