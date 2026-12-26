import { useEffect, useState } from 'react';

/** How the desktop layout fits the window. Keep in step with index.css. */
export interface Stage {
  /** Room for the wider panels. */
  wide: boolean;
  /** Room for the time zone with its chart; otherwise the thin bar. */
  zone: boolean;
  /** Everything but the model grows by this on a wall display. */
  k: number;
}

/** From 2560 px across, the interface keeps the size it has on a 1920 × 1080 screen. */
export function stageFor(width: number, height: number, finger: boolean): Stage {
  const fit = Math.min(width / 1920, height / 1080);
  const k = width >= 2560 ? Math.max(1, Math.floor(fit * 4) / 4) : 1;
  const w = width / k, h = height / k;
  // A tablet zooms in on the tunnels, in the lower half: nothing tall may stand there.
  return { wide: w >= 1280, zone: w >= 1400 && h >= 760 && !finger, k };
}

const read = () => stageFor(window.innerWidth, window.innerHeight, window.matchMedia('(pointer: coarse)').matches);

export function useStage(): Stage {
  const [stage, setStage] = useState(read);
  useEffect(() => {
    const on = () => setStage((was) => {
      const now = read();
      return was.wide === now.wide && was.zone === now.zone && was.k === now.k ? was : now;
    });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return stage;
}
