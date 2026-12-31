import { createContext, useCallback, useContext, useSyncExternalStore, type RefObject } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { useFilingActions } from '../../filing/filingActions';
import { createPictureViewer, pictureAway, type OpenViewer, type PictureViewer, type StripHandle } from './pictureViewer';

const PictureViewerContext = createContext<PictureViewer>(createPictureViewer());

export const PictureViewerProvider = PictureViewerContext.Provider;

export const usePictureViewer = () => useContext(PictureViewerContext);

export function useOpenViewer(viewer: PictureViewer): OpenViewer | null {
  return useSyncExternalStore(viewer.subscribe, viewer.state);
}

/** A post page's side of the viewer: opening one of its pictures, and which one to leave out of its strip meanwhile. */
export function usePagePictures(pageId: string, strip: RefObject<StripHandle | null>) {
  const viewer = usePictureViewer();
  const { stay } = useFilingActions();
  const reduceMotion = useReducedMotion();
  const awayId = useSyncExternalStore(viewer.subscribe, () => pictureAway(viewer.state(), pageId));
  const openPicture = useCallback((pictureId: string) => {
    stay();
    const located = reduceMotion ? null : strip.current?.locate(pictureId);
    void Promise.resolve(located ?? null).then((from) => viewer.open({ pageId, pictureId, from, strip: () => strip.current }));
  }, [viewer, stay, strip, pageId, reduceMotion]);
  return { awayId, openPicture };
}
