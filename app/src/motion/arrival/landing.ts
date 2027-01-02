/** The native PNG and its in-app copy share one 288dp canvas. */
export const SPLASH_CANVAS = 288;
export const SPLASH_SPAN = 440;
export const SPLASH_SIZE = SPLASH_CANVAS * SPLASH_SPAN / 1024;
export const DATE_MARK = 20;

export interface Landing {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

export function landingFrame(progress: number, width: number, height: number, target: Landing) {
  'worklet';
  const travel = 1 - (1 - progress) ** 3 * (1 + 3 * progress);
  const shrink = progress * progress * (3 - 2 * progress);
  const dx = target.x - width / 2;
  const dy = target.y - height / 2;
  // A small bow towards the margin. A centred destination travels straight up.
  const arc = Math.min(32, Math.abs(dx) * 0.18) * Math.sin(Math.PI * travel);
  return {
    translateX: dx * travel + Math.sign(dx) * arc,
    translateY: dy * travel,
    scale: 1 + (target.size / SPLASH_SIZE - 1) * shrink,
    artOpacity: 1 - Math.min(1, Math.max(0, (progress - 0.19) / 0.57)),
  };
}
