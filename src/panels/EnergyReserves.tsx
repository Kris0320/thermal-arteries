import { useTwin } from '../state/twinStore';
import { Module } from '../ui/layout';
import { Stat, Bar } from '../ui/primitives';
import { GRID_STATUS_LABELS } from './labels';

/**
 * Energy Reserves + Grid Status — one module, because grid status is what
 * makes a reserves figure meaningful.
 *
 * `gridStatus` is the only confirmed warning trigger in the MVP. No numeric
 * warning bands are implemented (Pass 1 scope); the amber-only-while-
 * load-shedding treatment lands in Pass 2.
 */
export function EnergyReserves() {
  const reserves = useTwin((s) => s.energyReservesPct);
  const gridStatus = useTwin((s) => s.gridStatus);
  return (
    <Module id="reserves" label="Energy Reserves" meta={GRID_STATUS_LABELS[gridStatus]}>
      <Stat value={Math.round(reserves)} unit="%" color="var(--warn)" />
      <Bar pct={reserves} color="var(--warn)" />
      <p className="mono reserves__grid">Grid status: {GRID_STATUS_LABELS[gridStatus]}</p>
    </Module>
  );
}
