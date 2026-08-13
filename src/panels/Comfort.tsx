import { useTwin } from '../state/twinStore';
import { Module } from '../ui/layout';
import { ValueReadout, Meter } from '../ui/primitives';

/**
 * Passenger Comfort. Green is a MEASURE hue — it identifies the metric, and
 * does not imply a threshold has been crossed.
 */
export function Comfort() {
  const comfort = useTwin((s) => s.passengerComfortPct);
  return (
    <Module id="comfort" label="Passenger Comfort">
      <ValueReadout value={Math.round(comfort)} unit="%" tone="comfort" />
      <Meter
        pct={comfort}
        tone="comfort"
        label="Passenger comfort"
        valueText={`${Math.round(comfort)} percent`}
      />
    </Module>
  );
}
