import { useTwin } from '../state/twinStore';
import { Module } from '../ui/layout';
import { Stat } from '../ui/primitives';

/**
 * Network Revenue — cumulative. Rendered in default ink: revenue is a
 * magnitude, not a status, so it carries no semantic hue (the baseline's
 * green is deliberately not carried forward).
 */
export function Revenue() {
  const revenue = useTwin((s) => s.cumulativeRevenueGbp);
  return (
    <Module id="revenue" label="Network Revenue">
      <Stat value={`£${revenue.toLocaleString()}`} />
    </Module>
  );
}
