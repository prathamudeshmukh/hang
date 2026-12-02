// Renders the room tiles' paper grain into assets/images (#117). Usage: npm run grain
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { greyPng } from './greyPng.ts';

export interface GrainDesign {
  /** The tile's side in pixels: it repeats across a room tile. */
  readonly pixels: number;
  /** The mock's `feTurbulence` frequency, per CSS px (a dp on the phone). */
  readonly perDp: number;
  /** Pixels per dp the PNG is drawn for, named by its `@3x` suffix. */
  readonly density: number;
  readonly octaves: number;
}

/** `.lavish/home-shadow-grain.html`: 0.85 per px over 3 octaves; 256px at 3× is an 85dp tile. */
export const GRAIN: GrainDesign = { pixels: 256, perDp: 0.85, density: 3, octaves: 3 };

const OUT_FILE = join(import.meta.dirname, '..', '..', 'assets', 'images', `grain@${GRAIN.density}x.png`);
const FREQUENCY_DIGITS = 4;

export function grainSvg({ pixels, perDp, density, octaves }: GrainDesign): string {
  const frequency = Number((perDp / density).toFixed(FREQUENCY_DIGITS));
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}">`,
    `<filter id="n" x="0" y="0" width="100%" height="100%">`,
    `<feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="${octaves}" stitchTiles="stitch"/>`,
    `<feColorMatrix type="saturate" values="0"/>`,
    `</filter>`,
    `<rect width="100%" height="100%" filter="url(#n)"/>`,
    `</svg>`,
  ].join('');
}

export function renderGrain(design: GrainDesign): Buffer {
  return greyPng(new Resvg(grainSvg(design)).render().pixels, design.pixels);
}

function main(): void {
  writeFileSync(OUT_FILE, renderGrain(GRAIN));
  process.stdout.write(`Wrote the grain to ${OUT_FILE}\n`);
}

// Node 22 has no import.meta.main.
const runDirectly = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (runDirectly) main();
