// ── The block opens into three layers ─────────────────────────────────────
// Closed, the block is to scale. Open, the gaps between layers are enlarged so
// the path of the heat between them can be followed. One value drives it all,
// kept outside React so that opening it re-renders nothing.
export type LayerName = 'surface' | 'tunnels' | 'store';

/** Units each layer rises when fully open. The section is drawn up out of the
 *  ground: the store stays at the bottom of the cut, the rest lifts off it. The
 *  store needs the larger gap: closed, it shares the tunnels' floor. */
const RISE: Record<LayerName, number> = { store: 0, tunnels: 4.5, surface: 5.7 };
const OPEN_SECONDS = 0.8;

export const layers = {
  /** 0 closed, 1 open: where it is going, and where it is now (eased). */
  target: 0,
  raw: 0,
  open: 0,
};

export function stepLayers(dt: number, instant: boolean) {
  const d = layers.target - layers.raw;
  if (d === 0) return;
  const step = instant ? 1 : Math.min(dt, 0.05) / OPEN_SECONDS;
  layers.raw = Math.abs(d) <= step ? layers.target : layers.raw + Math.sign(d) * step;
  const t = layers.raw;
  layers.open = t * t * t * (t * (t * 6 - 15) + 10);
}

export const lift = (name: LayerName, open = layers.open) => RISE[name] * open;
