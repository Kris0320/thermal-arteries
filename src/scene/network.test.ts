import { describe, expect, it } from 'vitest';
import { ARTERY_Z, BATTERY_X, ESTATE_X, FARM_ANCHORS, HEAT_RISERS, HEAT_RUNS, PIPE_R, rowY } from './network';

const all = Object.values(HEAT_RUNS);

describe('heat routes', () => {
  it('never run inside a train tunnel', () => {
    for (const run of all.flat()) for (const [, y, z] of [run.from, run.to]) for (const t of [ARTERY_Z[0], ARTERY_Z[2]]) {
      expect(Math.hypot(z - t, y - rowY(t))).toBeGreaterThan(PIPE_R * 0.999);
    }
  });

  it('leave both tunnels towards the centre pipe, whatever the destination', () => {
    for (const runs of all) {
      const cross = runs.filter((r) => r.id.startsWith('cross-'));
      expect(cross.map((r) => Math.sign(r.from[2])).sort()).toEqual([-1, -1, 1, 1]);
      for (const r of cross) expect(r.to[2]).toBe(0);
    }
  });

  it('end where the heat is used, and go no further', () => {
    const ends = (d: keyof typeof HEAT_RUNS) => [...new Set(HEAT_RUNS[d].filter((r) => !r.id.startsWith('cross-')).map((r) => r.to[0]))].sort((a, b) => a - b);
    expect(ends('battery')).toEqual([BATTERY_X]);
    expect(ends('estate')).toEqual([ESTATE_X]);
    expect(ends('farms')).toEqual(FARM_ANCHORS.map((f) => f.base[0]));
  });

  it('go down only to the battery', () => {
    expect(Object.values(HEAT_RISERS).flat().filter((r) => !r.up).map((r) => r.id)).toEqual(['riser-battery']);
  });
});
