// ── What the pointer is on, and the tip that explains it ──────────────────
// Kept apart from TwinState: nothing here is simulated, and nothing is chosen.
// No three.js either, so that the panels can use tips before the model loads.
import { create } from 'zustand';
import type { AssetId } from '../state/twinStore';

/** Parts of the model that explain themselves but cannot be selected. */
export type PartId = 'train' | 'tunnel-far' | 'tunnel-near' | 'pipe' | 'loop' | 'ground'
  | 'shaft-farm-1' | 'shaft-farm-2' | 'shaft-farm-3' | 'shaft-estate' | 'shaft-battery';
export type ReadingId = 'revenue' | 'temperature' | 'comfort' | 'reserves';

/** A stretch of the season bar. */
export type QuarterId = 'q1' | 'q2' | 'q3' | 'q4';

export type Tip = { id: AssetId | PartId | ReadingId | QuarterId; depthM?: number; /** Stands by this box; without one it follows the pointer. */ by?: DOMRect };

export const useTip = create<{ tip: Tip | null }>(() => ({ tip: null }));

/** Last place of the pointer, and whether it was a finger. */
export const pointer = { x: 0, y: 0, touch: false };

/** Long enough that crossing the model on the way elsewhere shows nothing. */
const DELAY_MS = 200;
let timer: ReturnType<typeof setTimeout> | undefined;
let latest: Tip | null = null;

export function showTip(tip: Tip, now = false) {
  clearTimeout(timer);
  latest = tip;
  // With a tip already open the visitor is reading: the next one comes at once.
  if (now || useTip.getState().tip) useTip.setState({ tip });
  else timer = setTimeout(() => useTip.setState({ tip }), DELAY_MS);
}
export function hideTip() {
  clearTimeout(timer);
  latest = null;
  if (useTip.getState().tip) useTip.setState({ tip: null });
}

const PANEL_IDS: readonly string[] = ['revenue', 'temperature', 'comfort', 'reserves', 'q1', 'q2', 'q3', 'q4'];
/** For the model, which learns late that the pointer has left it: a panel may have opened its own tip by then. */
export function hideModelTip() {
  if (!latest || !PANEL_IDS.includes(latest.id)) hideTip();
}

/** What a hit shape stands for. 'cover' only hides what is behind it. */
export type HitPart = PartId | 'cover' | 'deck' | 'wall' | 'slab' | 'train-far' | 'train-near';
export interface Hit { part?: HitPart; /** Where along the block. */ x: number; /** On top of the shape, not its side. */ top: boolean; depthM: number }

/** The part the pointer is on, from every shape under it, nearest first. */
export function pickPart(hits: Hit[], open: boolean, ends: { x0: number; x1: number }): { id: PartId; depthM?: number } | null {
  for (const [i, h] of hits.entries()) {
    switch (h.part) {
      case undefined: continue;
      case 'deck': if (open) return null; continue; // only there once the layers part
      case 'loop': if (open) return { id: 'loop' }; continue;
      case 'wall': if (!open) return { id: 'ground', depthM: h.depthM }; continue;
      case 'slab': return h.top ? null : { id: 'ground', depthM: h.depthM };
      case 'cover': return null;
      case 'train-far': case 'train-near':
        if (h.x > ends.x0 && h.x < ends.x1) return { id: 'train' };
        continue;
      case 'tunnel-far': case 'tunnel-near': {
        // A train is seen through the glass of its own tunnel.
        const train = h.part === 'tunnel-far' ? 'train-far' : 'train-near';
        return hits.slice(i).some((o) => o.part === train && o.x > ends.x0 && o.x < ends.x1) ? { id: 'train' } : { id: h.part };
      }
      default: return { id: h.part };
    }
  }
  return null;
}
