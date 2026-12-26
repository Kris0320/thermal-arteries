import { useEffect } from 'react';
import { useTwin } from '../state/twinStore';

/** The source demo runs at about eight seconds a quarter. */
export const QUARTER_MS = 8000;

/** One timer per quarter, so stepping by hand restarts the count. */
export function usePlay(playing: boolean) {
  const year = useTwin((s) => s.fiscalYear);
  const quarter = useTwin((s) => s.quarter);
  const advance = useTwin((s) => s.advanceQuarter);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(advance, QUARTER_MS);
    return () => window.clearTimeout(timer);
  }, [playing, year, quarter, advance]);
}
