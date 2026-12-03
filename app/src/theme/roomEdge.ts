import { ROOM_EDGE, type Scheme } from './tokens.ts';

export interface Grain {
  readonly blend: 'soft-light' | 'multiply' | 'screen';
  readonly opacity: number;
}

export interface RoomEdge {
  /** A CSS `boxShadow`, as React Native's new architecture draws it. */
  readonly shadow: string;
  readonly grain: Grain;
}

/** Pure: a room tile's shadow for the scheme, and its grain for whether the tile is painted with the room's colour. */
export function roomEdge({ scheme, painted }: { readonly scheme: Scheme; readonly painted: boolean }): RoomEdge {
  const shadow = ROOM_EDGE.shadow[scheme].map(({ y, blur, color }) => `0px ${y}px ${blur}px 0px ${color}`).join(', ');
  return { shadow, grain: painted ? ROOM_EDGE.grain.painted : ROOM_EDGE.grain.paper[scheme] };
}

/** Pure: where to lay copies of a `tile`-sized noise so they cover a square of `size`, overhanging its far edges. */
export function grainTiles(size: number, tile: number): readonly { readonly x: number; readonly y: number }[] {
  const across = Math.ceil(size / tile);
  return Array.from({ length: across * across }, (_, at) => ({ x: (at % across) * tile, y: Math.floor(at / across) * tile }));
}
