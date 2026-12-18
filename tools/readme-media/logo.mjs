// Draws the family's mark, logo.svg, as the PNGs the Docs Site and the README show.
//
//   node logo.mjs
//
// The mark's "Ex" is text in Roboto 700, so it is drawn here with the Roboto the Docs Site serves
// (wwwroot/fonts/roboto), never with whatever font a reader's browser would put in its place. It writes
// the Docs Site's favicon.png (64 px) and apple-touch-icon.png (180 px, square) into its wwwroot, and the
// README's docs/readme/logo.png (160 px, shown at 80).

import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const wwwroot = join(repo, 'dotnet', 'samples', 'ExGrid.Docs', 'wwwroot');
const svg = readFileSync(join(here, 'logo.svg'), 'utf8').replace(/<!--[\s\S]*?-->\s*/g, '');
const font = readFileSync(join(wwwroot, 'fonts', 'roboto', 'roboto-latin.woff2')).toString('base64');

const outputs = [
  [join(wwwroot, 'favicon.png'), 64],
  // A phone rounds a home screen icon's corners itself, and fills what is transparent with black.
  [join(wwwroot, 'apple-touch-icon.png'), 180, { square: true }],
  [join(repo, 'docs', 'readme', 'logo.png'), 160],
];

const browser = await chromium.launch({
  // A container's bundled Chromium when there is one; otherwise Playwright's own.
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  for (const [path, size, { square } = {}] of outputs) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(`<!DOCTYPE html><style>
      @font-face { font-family: Roboto; font-weight: 100 900; src: url(data:font/woff2;base64,${font}) format('woff2'); }
      html, body { margin: 0; background: transparent; }
      svg { display: block; width: ${size}px; height: ${size}px; }
    </style>${square ? svg.replace(' rx="96"', '') : svg}`);
    await page.evaluate(() => document.fonts.load('700 120px Roboto'));
    const ready = await page.evaluate(() => document.fonts.check('700 120px Roboto'));
    if (!ready) throw new Error('Roboto 700 did not load, so the mark would be drawn in another font');
    await page.locator('svg').screenshot({ path, omitBackground: true });
    console.log(`${path} (${size} px)`);
  }
} finally {
  await browser.close();
}
