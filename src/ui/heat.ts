// ── One temperature scale, for the pipes, the key and the reading ─────────
// Free of three, so the panels can use it without loading the 3D bundle.
import { SCENE_TOKENS } from './tokens';

/** Middle of the ramp, from the source audit: the pipes change colour between
 *  21.7 and 28.5 °C ambient. */
const CROSSOVER_C = 28;
/** Half-width of the ramp, so segments either side of the middle differ. */
const RAMP_C = 3.4;

/** 0 = cool, 0.5 = between, 1 = warm. */
export function thermalMix(tempC: number): number {
  const t = (tempC - (CROSSOVER_C - RAMP_C)) / (2 * RAMP_C);
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c); // smoothstep
}

/** The two stops to blend and how far. By way of a pale middle: blue mixed
 *  straight into orange turns grey or purple. */
export function thermalStops(tempC: number): { from: string; to: string; t: number } {
  const m = thermalMix(tempC);
  return m < 0.5
    ? { from: SCENE_TOKENS.thermalCool, to: SCENE_TOKENS.thermalMid, t: m * 2 }
    : { from: SCENE_TOKENS.thermalMid, to: SCENE_TOKENS.thermalWarm, t: m * 2 - 1 };
}

export function thermalCss(tempC: number): string {
  const { from, to, t } = thermalStops(tempC);
  return `color-mix(in srgb, ${to} ${Math.round(t * 100)}%, ${from})`;
}
