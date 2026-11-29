export type ShadeEdge = 'top' | 'bottom';

/** The wall colour a shade is drawn in: the feature wall's deeper tone, or the plain wall. */
export type ShadeTone = 'wallDeep' | 'wall';

export interface ShadeShape {
  /** The edge the shade is strongest at. */
  readonly edge: ShadeEdge;
  /** How much of the shade's height, from that edge, stays at full strength before the fade (0..1). */
  readonly hold: number;
  /** Full strength, as the wall colour's opacity. */
  readonly opacity: number;
}

export interface ShadeStop {
  readonly offset: number;
  readonly opacity: number;
}

const clampUnit = (value: number) => Math.min(1, Math.max(0, value));

/** A top-to-bottom gradient's stops: full strength across the hold at one edge, then clear by the other. */
export function shadeStops({ edge, hold, opacity }: ShadeShape): readonly ShadeStop[] {
  const held = clampUnit(hold);
  if (edge === 'top') {
    return [{ offset: 0, opacity }, { offset: held, opacity }, { offset: 1, opacity: 0 }];
  }
  return [{ offset: 0, opacity: 0 }, { offset: 1 - held, opacity }, { offset: 1, opacity }];
}
