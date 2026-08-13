// ── Slate Console — canonical colour values (Pass 2) ──────────────────────
// These are the SAME values declared in ui/tokens.css. CSS cannot import TS,
// so the two files mirror each other by hand: change a value here and change
// it there in the same commit.
//
// ⚠️ SCENE AGENT — DO NOT IMPORT THIS FILE YET.
// The scene branch must keep its own local values until Dashboard Pass 2 has
// been reviewed, merged to `main`, and the scene branch has rebased. See the
// handoff note at the bottom of this file.

/** Surfaces, darkest → lightest. The plate is the deepest region on screen. */
export const SURFACE = {
  /** Scene plate. Deliberately equal to the scene's own clear colour so the
   *  canvas and its header/legend rows form one uninterrupted field. */
  plate: '#0A0C10',
  /** Page field between the rails. */
  shell: '#0E1015',
  /** Rail surface — one continuous surface per rail, not per module. */
  surface: '#151A21',
  /** Selected / expanded row within a rail. */
  surfaceRaised: '#1B212A',
  /** Inset controls (stepper wells, meter tracks). */
  surfaceSunken: '#11151B',
} as const;

/** Ink scale, brightest → faintest. */
export const INK = {
  primary: '#E6E9EE',
  secondary: '#B3BCC9',
  muted: '#808B9A',
  faint: '#5C6674',
} as const;

/**
 * Semantic colour. RESERVED FOR STATE — never a large fill, never chrome.
 * Blue and green are *measure* hues (they say what a metric is); amber and
 * red are *warning* hues (they say something is wrong).
 */
export const SEMANTIC = {
  /** Temperature / thermal measure. */
  temp: '#5B9CF6',
  /** Passenger comfort / positive measured state. */
  comfort: '#4EC98A',
  /** Warning, stress, load shedding. */
  warn: '#E0A33C',
  /** Critical. */
  critical: '#E0605A',
} as const;

/**
 * The subset the scene needs, with the rules that come attached.
 *
 * Scene handoff notes (unchanged from the Pass 1 report):
 *  • `plate` MUST stay equal to the scene's `<color attach="background">`,
 *    or a seam appears between the canvas and its header/legend rows.
 *  • `temp` / `comfort` encode THERMAL STATE per segment — never the routing
 *    directive. Routing belongs to a separate channel (flow, pulse, direction).
 *  • `warn` is the dashboard's load-shedding hue. The heat battery must NOT
 *    use it, or a healthy battery reads as an active alarm.
 *  • There is no purple in this system; the diagnostic estate colour has no
 *    legend and must be retired.
 */
export const SCENE_TOKENS = {
  plate: SURFACE.plate,
  thermalCool: SEMANTIC.temp,
  thermalWarm: SEMANTIC.comfort,
  stress: SEMANTIC.warn,
  critical: SEMANTIC.critical,
  labelInk: INK.primary,
  labelInkMuted: INK.muted,
  labelSurface: SURFACE.surfaceRaised,
} as const;

export type SemanticTone = keyof typeof SEMANTIC;
