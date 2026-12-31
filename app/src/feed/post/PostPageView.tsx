import { useEffect, useMemo, useRef } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pill } from '@/theme/Pill';
import { NoteText, PostFitText } from '@/theme/Text';
import type { FeedPageViewProps } from '../FeedPageView';
import { PICTURE_LOST } from '../feedCopy';
import type { PostMedia } from '../feedPage';
import { PAGE_ACTIONS, POST_ACTIONS, stepOf, viewsPictures } from '../pageA11y';
import { useFeedTextFade, useFeedTrailFade, useHiddenUnderFlyer } from '../useFeedHero';
import { FilingRow } from '../filing/FilingRow';
import { PostImprint } from './PostImprint';
import { PostMeasure } from './PostMeasure';
import { PostStrip, type StripSide } from './PostStrip';
import { isMostlyCjk } from './postFit';
import { POST_NOTE_TOP } from './postLayout';
import { usePostStyles } from './postStyles';
import { usePostFit, type PostFit } from './usePostFit';
import { PageNote } from '../carryOn/PageNote';
import type { StripHandle } from './viewer/pictureViewer';
import { usePagePictures } from './viewer/pictureViewerContext';

interface WordsProps {
  readonly post: PostMedia;
  readonly fit: PostFit;
  readonly side: StripSide;
}

/** The words at their fitted step, or, for a picture-only post, the pictures in their place (#59 decision 6). */
function Words({ post, fit, side }: WordsProps) {
  if (post.words && fit.step) {
    return (
      <PostFitText step={fit.step} cjk={isMostlyCjk(post.words)} testID="feed-post-words" numberOfLines={fit.maxLines ?? undefined} ellipsizeMode="tail">
        {post.words}
      </PostFitText>
    );
  }
  return !post.words && fit.strip ? <PostStrip pictures={post.pictures} strip={fit.strip} side={side} /> : null;
}

/** What answers the words under the seam: their pictures, or the line saying none came (#110). */
function Answer({ post, fit, side }: WordsProps) {
  const styles = usePostStyles();
  if (!post.words) return null;
  if (fit.strip) {
    return (
      <>
        <View style={styles.seam} />
        <PostStrip pictures={post.pictures} strip={fit.strip} side={side} />
      </>
    );
  }
  if (!post.pictureLost) return null;
  return (
    <>
      <View style={styles.seam} />
      <NoteText testID="feed-picture-lost" numberOfLines={1}>{PICTURE_LOST}</NoteText>
    </>
  );
}

/** A post page set as a broadside (DESIGN.md §8): note, words sized to own the page, imprint, picture, pills. */
export function PostPageView({ page, post, height, bottomInset, onOpen, onMove, onStep, onMediaDrawn }: FeedPageViewProps & { readonly post: PostMedia }) {
  const styles = usePostStyles();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const textFade = useFeedTextFade();
  const trailFade = useFeedTrailFade();
  const { id } = page.card;
  const hidden = useHiddenUnderFlyer(id);
  const strip = useRef<StripHandle>(null);
  const { awayId, openPicture } = usePagePictures(id, strip);
  const side = useMemo(() => ({ ref: strip, awayId, onPick: openPicture }), [awayId, openPicture]);
  const [firstPicture] = post.pictures;
  const { fit, onBodyLayout, onImprintLayout, onMeasured, measureKey } = usePostFit({
    words: post.words,
    signed: post.imprint !== null,
    pictures: post.pictures,
    pictureLost: post.pictureLost,
    pageHeight: height,
    fontScale,
  });
  useEffect(() => {
    if (fit.ready) onMediaDrawn(id);
  }, [fit.ready, id, onMediaDrawn]);

  return (
    <View style={[styles.page, { height, paddingTop: insets.top + POST_NOTE_TOP, paddingBottom: bottomInset }]}>
      <View
        style={styles.content}
        accessible
        accessibilityLabel={page.accessibilityLabel}
        accessibilityActions={firstPicture ? POST_ACTIONS : PAGE_ACTIONS}
        onAccessibilityAction={(event) => {
          const step = stepOf(event);
          if (step) onStep(step);
          if (firstPicture && viewsPictures(event)) openPicture(firstPicture.id);
        }}
      >
        <Animated.View style={textFade}>
          <PageNote page={page} />
        </Animated.View>
        <View style={styles.body} onLayout={onBodyLayout}>
          {fit.measuring && post.words ? <PostMeasure key={measureKey} words={post.words} onMeasured={onMeasured} /> : null}
          <View style={[!fit.ready && styles.unsettled, hidden && styles.hidden]}>
            <Words post={post} fit={fit} side={side} />
          </View>
          <View style={!fit.ready && styles.unsettled}>
            <Animated.View style={trailFade}>
              <PostImprint imprint={post.imprint} onLayout={onImprintLayout} />
            </Animated.View>
          </View>
          <View style={!fit.ready && styles.unsettled}>
            <Answer post={post} fit={fit} side={side} />
          </View>
        </View>
      </View>
      <Animated.View style={trailFade}>
        {page.filing ? <FilingRow page={page} filing={page.filing} bottomInset={bottomInset} /> : null}
      </Animated.View>
      <Animated.View style={[styles.pills, trailFade]}>
        {page.filing || page.letGo ? null : <Pill kind="filled" label="Move" testID="feed-move" onPress={() => onMove(page)} />}
        <Pill label={page.action} testID="feed-open" onPress={() => onOpen(page)} />
      </Animated.View>
    </View>
  );
}
