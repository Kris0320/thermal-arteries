import { useTwin } from '../state/twinStore';
import { Module } from '../ui/layout';
import { Stat, Bar } from '../ui/primitives';

/** Passenger Comfort. Static measure hue; no warning bands (Pass 1). */
export function Comfort() {
  const comfort = useTwin((s) => s.passengerComfortPct);
  return (
    <Module id="comfort" label="Passenger Comfort">
      <Stat value={Math.round(comfort)} unit="%" color="var(--good)" />
      <Bar pct={comfort} color="var(--good)" />
    </Module>
  );
}
