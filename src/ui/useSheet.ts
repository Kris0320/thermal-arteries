import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { settle, sheetHeights, type Level } from './sheet';

/** Keep in step with the breakpoint in index.css. */
const QUERY = '(max-width: 1023.98px)';
const watch = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};
export const useNarrow = () => useSyncExternalStore(watch, () => window.matchMedia(QUERY).matches);

const screenHeight = () => document.documentElement.clientHeight;

/** Height of the sheet: set by dragging its head, or by the buttons in it. */
export function useSheet() {
  const [level, setLevel] = useState<Level>(() => (screenHeight() < 520 ? 'peek' : 'half'));
  const [drag, setDrag] = useState<number | null>(null);
  const [screen, setScreen] = useState(screenHeight);
  /** The head, plus the safe area under it. */
  const [low, setLow] = useState(0);
  const headRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const read = () => setScreen(screenHeight());
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, []);
  useLayoutEffect(() => {
    const el = headRef.current!;
    const read = () => setLow(el.offsetHeight + (parseFloat(getComputedStyle(el.parentElement!).paddingBottom) || 0));
    const ro = new ResizeObserver(read);
    ro.observe(el);
    read();
    return () => ro.disconnect();
  }, []);

  const heights = sheetHeights(screen, low);
  const live = useRef(heights);
  live.current = heights;

  // Drag by the head. Its buttons still work: a drag starts only after real movement.
  useEffect(() => {
    const el = headRef.current!;
    let start: { y: number; h: number } | null = null, last = { y: 0, t: 0 }, speed = 0, moved = false;
    const height = (y: number) => Math.max(live.current.peek, Math.min(live.current.full, start!.h + start!.y - y));
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      start = { y: e.clientY, h: el.parentElement!.offsetHeight };
      last = { y: e.clientY, t: e.timeStamp };
      speed = 0;
      moved = false;
    };
    const move = (e: PointerEvent) => {
      if (!start || (!moved && Math.abs(e.clientY - start.y) < 6)) return;
      if (!moved) { moved = true; el.setPointerCapture(e.pointerId); }
      const dt = e.timeStamp - last.t;
      if (dt > 0) speed = 0.6 * ((last.y - e.clientY) / dt) + 0.4 * speed;
      last = { y: e.clientY, t: e.timeStamp };
      setDrag(height(e.clientY));
    };
    const up = (e: PointerEvent) => {
      if (start && moved) {
        if (e.timeStamp - last.t > 100) speed = 0; // held still before letting go
        setLevel(settle(height(last.y), speed, live.current));
        setDrag(null);
      }
      start = null;
      setTimeout(() => { moved = false; }); // the click that ends a mouse drag comes first
    };
    const click = (e: MouseEvent) => { if (moved) { e.stopPropagation(); e.preventDefault(); } };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('click', click, true);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('click', click, true);
    };
  }, []);

  const raise = useCallback(() => setLevel((l) => (l === 'peek' ? 'half' : l)), []);
  const lower = useCallback(() => setLevel((l) => (l === 'full' ? 'half' : l)), []);
  return {
    level, setLevel, raise, lower, headRef,
    dragging: drag !== null,
    height: drag ?? heights[level],
    /** What the model has to stay clear of. The full sheet hides it anyway, so there it stays as for half. */
    covers: level === 'peek' ? heights.peek : heights.half,
  };
}
