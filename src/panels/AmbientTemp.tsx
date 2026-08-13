import { useTwin } from '../state/twinStore';
import { RANGES } from '../sim/model';
import { Module } from '../ui/layout';
import { Stat, Bar } from '../ui/primitives';

/** Core Ambient Temperature. Static measure hue; no warning bands (Pass 1). */
export function AmbientTemp() {
  const tempC = useTwin((s) => s.ambientTempC);
  const [, max] = RANGES.ambientTempC;
  return (
    <Module id="ambient" label="Core Ambient Temperature">
      <Stat value={tempC.toFixed(1)} unit="°C" color="var(--temp)" />
      <Bar pct={(tempC / max) * 100} color="var(--temp)" />
    </Module>
  );
}
