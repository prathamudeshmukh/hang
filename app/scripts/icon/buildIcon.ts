// Renders the app icon's PNGs into assets/images (#74). Usage: npm run icon
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { CANVAS, HANG_ICON, ICON_BACKGROUND, type IconDesign, tilesSvg } from './iconArt.ts';

const OUT_DIR = join(import.meta.dirname, '..', '..', 'assets', 'images');
const MONOCHROME_INK = '#000000';

export type IconLayers = Readonly<Record<string, string>>;

function splashSvg({ splash }: IconDesign): string {
  const prints = ['mountain', 'waves', 'birds', 'flower'];
  const images = splash.map(({ x, y, width, height }, index) => {
    const png = readFileSync(join(OUT_DIR, 'salon', prints[index] + '@3x.png')).toString('base64');
    return `<image x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" href="data:image/png;base64,${png}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS}" height="${CANVAS}">${images.join('')}</svg>`;
}

/** Each image app.json names, as SVG. */
export function iconLayers(design: IconDesign): IconLayers {
  return {
    'icon.png': tilesSvg(design.foreground, { background: ICON_BACKGROUND }),
    'android-icon-foreground.png': tilesSvg(design.foreground),
    'android-icon-monochrome.png': tilesSvg(design.monochrome, { ink: MONOCHROME_INK }),
    'splash-icon.png': splashSvg(design),
  };
}

export function renderPng(svg: string): Buffer {
  return new Resvg(svg).render().asPng();
}

function main(): void {
  for (const [file, svg] of Object.entries(iconLayers(HANG_ICON))) {
    writeFileSync(join(OUT_DIR, file), renderPng(svg));
  }
  process.stdout.write(`Wrote the icon to ${OUT_DIR}\n`);
}

// Node 22 has no import.meta.main.
const runDirectly = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (runDirectly) main();
