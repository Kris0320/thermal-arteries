// ── The bottom sheet on phones: where it stops ────────────────────────────
// Sizes in pixels. Same behaviour as in Kris's port-operations project.
export type Level = 'peek' | 'half' | 'full';
export type Heights = Record<Level, number>;

/** Title bar plus the least height in which the whole model still reads. */
const MODEL_MIN = 64 + 270;

/** `low`: the part of the sheet that always shows. */
export const sheetHeights = (screen: number, low: number): Heights => ({
  peek: low,
  half: Math.max(Math.min(Math.round(screen * 0.52), screen - MODEL_MIN), low + 96),
  full: Math.max(Math.round(screen * 0.9), low + 96),
});

/** Where the sheet stops after a drag. `speed` is px per ms, upward positive, so a flick reaches the next stop. */
export function settle(height: number, speed: number, heights: Heights): Level {
  const aim = height + speed * 160;
  return (Object.keys(heights) as Level[]).reduce((best, l) => (Math.abs(heights[l] - aim) < Math.abs(heights[best] - aim) ? l : best));
}

/** Tapping the handle goes up first, then all the way down, as in Apple Maps. */
export const NEXT_LEVEL: Record<Level, Level> = { peek: 'half', half: 'full', full: 'peek' };
