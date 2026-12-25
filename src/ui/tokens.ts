// ── Night city — canonical colour values ────────────────────────────
// Mirrored by hand in ui/tokens.css (CSS cannot import TS): change both.

/** Values the 3D scene shares with the interface. */
export const SCENE_TOKENS = {
  /** Sky, fog and page background are one value, so the model has no edge. */
  plate: '#04080E',
  /** THERMAL STATE per segment only — never the routing directive. */
  thermalCool: '#2E9BFF',
  thermalMid: '#D2D8C6',
  /** Also the colour of heat itself: arriving, or in store. */
  thermalWarm: '#FF7F3F',
  accent: '#EAF5FF',
  labelInk: '#F2F8FE',
  labelInkMuted: '#C2D3E2',
  labelSurface: 'rgba(6,14,24,0.88)',
} as const;
