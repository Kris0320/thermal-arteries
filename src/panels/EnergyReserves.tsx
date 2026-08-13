import { useTwin } from '../state/twinStore';
import { Module } from '../ui/layout';
import { ValueReadout, Meter, StatusChip } from '../ui/primitives';
import { GRID_STATUS_LABELS } from './labels';

/**
 * Energy Reserves + Grid Status — one module, because grid status is what
 * makes a reserves figure meaningful.
 *
 * `gridStatus === 'load_shedding'` is the ONLY warning trigger in the MVP —
 * there are no invented numeric thresholds. When nominal, nothing here is
 * amber. When shedding, the warning is carried on three channels at once so
 * it never depends on colour alone:
 *
 *   1. amber chip with the literal label,
 *   2. a restrained accent rule at the rail edge (`accent="warn"`),
 *   3. meter emphasis — a tinted track, so a 0% reserve still reads as a
 *      warning even though the fill has no width.
 */
export function EnergyReserves() {
  const reserves = useTwin((s) => s.energyReservesPct);
  const gridStatus = useTwin((s) => s.gridStatus);
  const shedding = gridStatus === 'load_shedding';

  return (
    <Module
      id="reserves"
      label="Energy Reserves"
      accent={shedding ? 'warn' : undefined}
      meta={
        <StatusChip tone={shedding ? 'warn' : 'neutral'}>{GRID_STATUS_LABELS[gridStatus]}</StatusChip>
      }
    >
      <ValueReadout value={Math.round(reserves)} unit="%" tone={shedding ? 'warn' : 'neutral'} />
      <Meter
        pct={reserves}
        tone={shedding ? 'warn' : 'neutral'}
        emphasis={shedding ? 'warn' : undefined}
        label="Energy reserves"
        valueText={`${Math.round(reserves)} percent, grid ${GRID_STATUS_LABELS[gridStatus].toLowerCase()}`}
      />
    </Module>
  );
}
