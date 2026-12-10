import { useEffect } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pill } from '@/theme/Pill';
import { NoteText, PostFitText } from '@/theme/Text';
import type { FeedPageViewProps } from '../FeedPageView';
import { PICTURE_LOST } from '../feedCopy';
import type { PostMedia } from '../feedPage';
import { PAGE_ACTIONS, stepOf } from '../pageA11y';
import { useFeedTextFade, useFeedTrailFade, useHiddenUnderFlyer } from '../useFeedHero';
import { FilingRow } from '../filing/FilingRow';
import { PostImprint } from './PostImprint';
import { PostMeasure } from './PostMeasure';
import { PostPicture } from './PostPicture';
import { isMostlyCjk } from './postFit';
import { POST_NOTE_TOP } from './postLayout';
import { usePostStyles } from './postStyles';
import { usePostFit, type PostFit } from './usePostFit';
import { PageNote } from '../carryOn/PageNote';

interface WordsProps {
  readonly id: string;
  readonly post: PostMedia;
  readonly fit: PostFit;
}

/** The words at their fitted step, or, for a picture-only post, the picture in their place (#59 decision 6). */
function Words({ id, post, fit }: WordsProps) {
  if (post.words && fit.step) {
    return (
      <PostFitText step={fit.step} cjk={isMostlyCjk(post.words)} testID="feed-post-words" numberOfLines={fit.maxLines ?? undefined} ellipsizeMode="tail">
        {post.words}
      </PostFitText>
    );
  }
  return !post.words && post.picture && fit.picture ? <PostPicture id={id} media={post.picture} box={fit.picture} /> : null;
}

/** What answers the words under the seam: their picture, or the line saying it never came (#110). */
function Answer({ id, post, fit }: WordsProps) {
  const styles = usePostStyles();
  if (!post.words) return null;
  if (post.picture && fit.picture) {
    return (
      <>
        <View style={styles.seam} />
        <PostPicture id={id} media={post.picture} box={fit.picture} />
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
  const { fit, onBodyLayout, onImprintLayout, onMeasured, measureKey } = usePostFit({
    words: post.words,
    signed: post.imprint !== null,
    picture: post.picture,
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
        accessibilityActions={PAGE_ACTIONS}
        onAccessibilityAction={(event) => {
          const step = stepOf(event);
          if (step) onStep(step);
        }}
      >
        <Animated.View style={textFade}>
          <PageNote page={page} />
        </Animated.View>
        <View style={styles.body} onLayout={onBodyLayout}>
          {fit.measuring && post.words ? <PostMeasure key={measureKey} words={post.words} onMeasured={onMeasured} /> : null}
          <View style={[!fit.ready && styles.unsettled, hidden && styles.hidden]}>
            <Words id={id} post={post} fit={fit} />
          </View>
          <View style={!fit.ready && styles.unsettled}>
            <Animated.View style={trailFade}>
              <PostImprint imprint={post.imprint} onLayout={onImprintLayout} />
            </Animated.View>
          </View>
          <View style={!fit.ready && styles.unsettled}>
            <Answer id={id} post={post} fit={fit} />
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
