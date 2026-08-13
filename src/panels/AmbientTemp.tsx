import { useTwin } from '../state/twinStore';
import { RANGES } from '../sim/model';
import { Module } from '../ui/layout';
import { ValueReadout, Meter } from '../ui/primitives';

/**
 * Core Ambient Temperature. Blue is a MEASURE hue here — it says the metric is
 * thermal, not that anything is wrong. No warning bands: `gridStatus` is the
 * only confirmed warning trigger in the MVP.
 */
export function AmbientTemp() {
  const tempC = useTwin((s) => s.ambientTempC);
  const [, max] = RANGES.ambientTempC;
  return (
    <Module id="ambient" label="Core Ambient Temperature">
      <ValueReadout value={tempC.toFixed(1)} unit="°C" tone="temp" />
      <Meter
        pct={(tempC / max) * 100}
        tone="temp"
        label="Core ambient temperature"
        valueText={`${tempC.toFixed(1)} degrees Celsius`}
      />
    </Module>
  );
}
