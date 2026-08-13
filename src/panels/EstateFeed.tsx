import { useTwin } from '../state/twinStore';
import { RANGES } from '../sim/model';
import { Module, KeyValues } from '../ui/layout';

const STEP_C = 1;

/**
 * Housing Estate Feed.
 *
 * The target is adjustable in BOTH ATO states (TwinState v2 correction — the
 * source operator moves it 25 → 30 → 20 with ATO enabled throughout). There
 * is no ATO gate here; SPEC §4's older "enabled only when ATO off" row is
 * superseded by §2c.
 *
 * The disabled ends are contract-derived from `RANGES.estateFeedTempC`
 * (4–30 °C), not an invented UI threshold.
 */
export function EstateFeed() {
  const targetC = useTwin((s) => s.estateFeedTargetTempC);
  const currentC = useTwin((s) => s.estateFeedCurrentTempC);
  const adjustEstateFeed = useTwin((s) => s.adjustEstateFeed);
  const [minC, maxC] = RANGES.estateFeedTempC;

  const tracking =
    currentC < targetC ? 'Tracking up' : currentC > targetC ? 'Tracking down' : 'At target';

  return (
    <Module id="estate" label="Housing Estate Feed" meta={tracking}>
      <KeyValues
        items={[
          { key: 'Current feed', value: `${currentC.toFixed(1)}°C` },
          { key: 'Target', value: `${targetC}°C` },
        ]}
      />
      <div className="estate__controls">
        <button
          type="button"
          onClick={() => adjustEstateFeed(-STEP_C)}
          disabled={targetC <= minC}
          aria-label={`Decrease estate feed target by ${STEP_C} degree`}
        >
          −
        </button>
        <span className="mono estate__range">
          {minC}–{maxC}°C
        </span>
        <button
          type="button"
          onClick={() => adjustEstateFeed(STEP_C)}
          disabled={targetC >= maxC}
          aria-label={`Increase estate feed target by ${STEP_C} degree`}
        >
          +
        </button>
      </div>
    </Module>
  );
}
