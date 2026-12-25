import { Minus, Plus } from 'lucide-react';
import { useTwin } from '../state/twinStore';
import { RANGES } from '../sim/model';
import { Panel } from '../ui/primitives';

export function EstateFeed() {
  const target = useTwin((s) => s.estateFeedTargetTempC);
  const current = useTwin((s) => s.estateFeedCurrentTempC);
  const adjust = useTwin((s) => s.adjustEstateFeed);
  const [min, max] = RANGES.estateFeedTempC;
  return (
    <Panel title="Housing heat target">
      <div className="stepper">
        <button type="button" className="icon-btn" onClick={() => adjust(-1)} disabled={target <= min} aria-label="Lower target by 1 degree">
          <Minus size={18} />
        </button>
        <output aria-live="polite">{target}<small>°C</small></output>
        <button type="button" className="icon-btn" onClick={() => adjust(1)} disabled={target >= max} aria-label="Raise target by 1 degree">
          <Plus size={18} />
        </button>
      </div>
      <p className="note">Now {current.toFixed(1)}°C. A new target moves it part of the way; sending heat to homes closes the gap.</p>
    </Panel>
  );
}
