import type { Rect, Size } from '../../../hero/geometry.ts';
import { fittedSize } from '../../image/zoom.ts';

/** Pulling a picture down to close it (#64), as plain numbers shared by the gesture's worklets and the tests. */
export const PULL = {
  /** Let go past this, or faster than `flingDpPerSec` downwards, and it closes. */
  closeDp: 96,
  flingDpPerSec: 900,
  /** What it shrinks to when pulled a whole page. */
  shrinkTo: 0.7,
  /** The part of a page's pull that clears the room behind it. */
  clearsAt: 0.6,
} as const;

function pulledPart(pull: number, pageHeight: number): number {
  'worklet';
  return pageHeight > 0 ? Math.min(1, Math.max(0, pull / pageHeight)) : 0;
}

export function pullScale(pull: number, pageHeight: number): number {
  'worklet';
  return 1 - (1 - PULL.shrinkTo) * pulledPart(pull, pageHeight);
}

/** How dark the room behind stays while pulling. */
export function roomLeft(pull: number, pageHeight: number): number {
  'worklet';
  return 1 - Math.min(1, pulledPart(pull, pageHeight) / PULL.clearsAt);
}

export function closesOnRelease(pull: number, velocity: number): boolean {
  'worklet';
  return pull > 0 && (pull > PULL.closeDp || velocity > PULL.flingDpPerSec);
}

export interface HeldPicture {
  readonly page: Size;
  /** Height over width. */
  readonly ratio: number;
  /** How far down it's pulled; 0 at rest. */
  readonly pull: number;
}

/** Where the viewer draws a picture: whole, centred, and wherever a pull has it. */
export function heldRect({ page, ratio, pull }: HeldPicture): Rect {
  const fitted = fittedSize(page, ratio);
  const scale = pullScale(pull, page.height);
  const [width, height] = [fitted.width * scale, fitted.height * scale];
  return { x: (page.width - width) / 2, y: (page.height - height) / 2 + pull, width, height };
}
