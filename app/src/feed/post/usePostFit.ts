import { useCallback, useMemo, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { POST_FIT, type PostFitStep } from '@/theme/typeScale';
import { fitStep, type MeasuredStep, type WordsFit } from './postFit';
import { pictureStrip, type PictureStrip } from './pictureStrip';
import type { PostPicture } from './postPictures';
import { answerCap, contentRoom, lostAnswerHeight, wordsRoom, type Box } from './postLayout';

type Slots = readonly (MeasuredStep | null)[];
const UNMEASURED: Slots = POST_FIT.map(() => null);

/** The hidden settings of the words, one per `post-fit` step, keyed so new words or a new width measure again (#59 decision 5). */
function useMeasuredSteps(key: string) {
  const [state, setState] = useState<{ readonly key: string; readonly slots: Slots }>({ key, slots: UNMEASURED });
  const slots = state.key === key ? state.slots : UNMEASURED;
  // The measure remounts on a new key, so a result can only belong to the key it was set under.
  const onMeasured = useCallback(
    (at: number, step: MeasuredStep) =>
      setState((previous) => {
        const current = previous.key === key ? previous.slots : UNMEASURED;
        return { key, slots: current.map((slot, index) => (index === at ? step : slot)) };
      }),
    [key],
  );
  const measured = slots.every((slot) => slot !== null) ? (slots as readonly MeasuredStep[]) : null;
  return { measured, onMeasured, key };
}

function useLaidOutBox() {
  const [box, setBox] = useState<Box | null>(null);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setBox((previous) => (previous?.width === width && previous.height === height ? previous : { width, height }));
  }, []);
  return [box, onLayout] as const;
}

export interface PostFitInput {
  readonly words: string | null;
  /** False when nobody signs: no imprint line, and no gap kept for one. */
  readonly signed: boolean;
  readonly pictures: readonly PostPicture[];
  /** The post showed pictures and none came: its line answers the words instead (#110). */
  readonly pictureLost: boolean;
  readonly pageHeight: number;
  readonly fontScale: number;
}

export interface PostFit {
  /** Null until measured; a picture-only post is ready as soon as the body is laid out. */
  readonly step: PostFitStep | null;
  readonly maxLines: number | null;
  readonly strip: PictureStrip | null;
  readonly ready: boolean;
  /** True while the hidden settings still have to be laid out. */
  readonly measuring: boolean;
}

const stepOfSize = (fit: WordsFit | null) => POST_FIT.find(({ size }) => size === fit?.size) ?? null;

/** Lays a post page out: which `post-fit` step the words take, and its pictures' strip (DESIGN.md §8). */
export function usePostFit({ words, signed, pictures, pictureLost, pageHeight, fontScale }: PostFitInput) {
  const [body, onBodyLayout] = useLaidOutBox();
  const [imprint, onImprintLayout] = useLaidOutBox();
  const { measured, onMeasured, key: measureKey } = useMeasuredSteps(`${body?.width ?? 0}:${fontScale}:${words ?? ''}`);
  const fit = useMemo((): PostFit => {
    const signing = signed ? (imprint?.height ?? null) : 0;
    const content = body && signing !== null ? contentRoom({ body: body.height, imprint: signed ? signing : null }) : null;
    const maxHeight = words && content !== null ? answerCap({ pageHeight, content, fontScale }) : content;
    const strip = body && maxHeight !== null ? pictureStrip({ width: body.width, ratios: pictures.map(({ ratio }) => ratio), maxHeight }) : null;
    const answer = strip?.height ?? (pictureLost ? lostAnswerHeight(fontScale) : null);
    const wordsFit = words && content !== null && measured ? fitStep(wordsRoom(content, answer), measured) : null;
    const ready = words ? wordsFit !== null : content !== null;
    return { step: stepOfSize(wordsFit), maxLines: wordsFit?.maxLines ?? null, strip, ready, measuring: Boolean(words && body && !measured) };
  }, [body, imprint, measured, pictures, pictureLost, pageHeight, words, signed, fontScale]);
  return { fit, onBodyLayout, onImprintLayout, onMeasured, measureKey };
}
