// ── Daylight section — canonical colour values ────────────────────────────
// Mirrored by hand in ui/tokens.css (CSS cannot import TS): change both.

/** Values the 3D scene shares with the interface. */
export const SCENE_TOKENS = {
  /** Sky, fog and page background are one value, so the model has no edge. */
  plate: '#DDE3E5',
  /** THERMAL STATE per segment only — never the routing directive. */
  thermalCool: '#2F7DE1',
  thermalWarm: '#17A673',
  accent: '#0B3B5C',
  labelInk: '#12202B',
  labelInkMuted: '#3D4C58',
  labelSurface: '#FFFFFF',
} as const;
