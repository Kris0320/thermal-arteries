import { useTwin } from '../state/twinStore';
import { Module } from '../ui/layout';
import { ValueReadout } from '../ui/primitives';

/**
 * Network Revenue — cumulative, and the monitoring rail's single hero value.
 *
 * Neutral ink by design: revenue is a magnitude, not a status. Colouring it
 * green would assert that more revenue is a positive *measured state*, which
 * is exactly the kind of unearned claim this interface avoids.
 */
export function Revenue() {
  const revenue = useTwin((s) => s.cumulativeRevenueGbp);
  return (
    <Module id="revenue" label="Network Revenue">
      <ValueReadout size="hero" value={`£${revenue.toLocaleString()}`} tone="neutral" />
    </Module>
  );
}
