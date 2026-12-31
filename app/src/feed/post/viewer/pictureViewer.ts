import type { Rect } from '../../../hero/geometry.ts';
import { createImageViewer, type ImageViewer } from '../../image/imageChrome.ts';

/** The strip a picture was opened from: it follows the viewer, and says where the picture goes home to. */
export interface StripHandle {
  /** Scrolls the picture into the strip's view, unseen behind the viewer. */
  readonly reveal: (pictureId: string) => void;
  /** Where the picture is drawn in the window; null when it isn't. */
  readonly locate: (pictureId: string) => Promise<Rect | null>;
}

/** boarding: the flyer is being drawn over the strip. Nothing answers a touch until it has landed. */
export type ViewerPhase = 'boarding' | 'opening' | 'open' | 'closing';

export interface PictureToOpen {
  readonly pageId: string;
  readonly pictureId: string;
  /** Null under Reduce motion, or when it can't be measured: the viewer fades in and out instead. */
  readonly from: Rect | null;
  /** Asked each time, since the strip is laid out again as pictures arrive. */
  readonly strip: () => StripHandle | null;
}

export interface OpenViewer extends PictureToOpen {
  readonly phase: ViewerPhase;
  /** The count and zoom, as on image pages (#60); new for each opening. */
  readonly chrome: ImageViewer;
}

export type PictureViewer = ReturnType<typeof createPictureViewer>;

/** A post's pictures full screen (#64): one per open feed, read with useSyncExternalStore. */
export function createPictureViewer() {
  let state: OpenViewer | null = null;
  const listeners = new Set<() => void>();
  const change = (next: OpenViewer | null) => {
    if (next === state) return;
    state = next;
    listeners.forEach((listener) => listener());
  };
  const step = (from: ViewerPhase, to: ViewerPhase) => {
    if (state?.phase === from) change({ ...state, phase: to });
  };
  const close = () => {
    if (state?.phase === 'boarding') change(null);
    else step('open', 'closing');
  };

  return {
    state: () => state,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** A second tap while one is open changes nothing. */
    open(target: PictureToOpen): void {
      if (state) return;
      const chrome = createImageViewer();
      chrome.show(target.pictureId);
      change({ ...target, phase: 'boarding', chrome });
    },
    launched: () => step('boarding', 'opening'),
    landed: () => step('opening', 'open'),
    /** A swipe reached another picture; the strip underneath keeps up, so closing lands on it. */
    turnTo(pictureId: string): void {
      if (state?.phase !== 'open' || state.pictureId === pictureId) return;
      state.chrome.show(pictureId);
      state.strip()?.reveal(pictureId);
      change({ ...state, pictureId });
    },
    close,
    closed: () => change(null),
    /** Back zooms out first, then closes the viewer; the feed keeps it only when no viewer is open. */
    takesBack(): boolean {
      if (!state) return false;
      if (!state.chrome.backZoomsOut()) close();
      return true;
    },
  };
}

/** The picture the strip leaves out while the viewer has it; a viewer that fades never took it. */
export function pictureAway(state: OpenViewer | null, pageId: string): string | null {
  return state?.from && state.pageId === pageId && state.phase !== 'boarding' ? state.pictureId : null;
}
