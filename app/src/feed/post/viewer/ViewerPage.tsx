import { memo } from 'react';
import { View } from 'react-native';
import type { Size } from '@/hero/geometry';
import { fittedSize } from '../../image/zoom';
import { useImageChrome } from '../../image/useImageChrome';
import { ZoomableImage } from '../../image/ZoomableImage';
import { PAGE_ACTIONS, stepOf, type PageStep } from '../../pageA11y';
import type { PostPicture } from '../postPictures';
import { useViewerStyles } from './viewerStyles';

interface ViewerPageProps {
  readonly picture: PostPicture;
  readonly page: Size;
  readonly label: string;
  readonly onDrawn: (id: string) => void;
  /** TalkBack's way to swipe. */
  readonly onStep: (step: PageStep) => void;
}

/** One picture, whole on the screen, that zooms as an image page does (#60); dashed while it's on its way. */
export const ViewerPage = memo(function ViewerPage({ picture, page, label, onDrawn, onStep }: ViewerPageProps) {
  const styles = useViewerStyles();
  const { id, uri, ratio, original } = picture;
  const { zoomable, onTap, onZoomChange } = useImageChrome(id);
  return (
    <View
      style={page}
      accessible
      accessibilityLabel={label}
      accessibilityActions={PAGE_ACTIONS}
      onAccessibilityAction={(event) => {
        const step = stepOf(event);
        if (step) onStep(step);
      }}
    >
      {uri ? null : <View style={[styles.waitingRoom, page]}><View style={[styles.waiting, fittedSize(page, ratio)]} /></View>}
      <ZoomableImage ref={zoomable} picture={{ id, thumb: uri, original, ratio }} page={page} onTap={onTap} onZoomChange={onZoomChange} onDrawn={() => onDrawn(id)} />
    </View>
  );
});
