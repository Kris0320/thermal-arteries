import { Minus, Plus } from 'lucide-react';
import { useCopy } from '../i18n';
import { useTwin } from '../state/twinStore';
import { RANGES } from '../sim/model';
import { Panel } from '../ui/primitives';

export function EstateFeed() {
  const t = useCopy();
  const target = useTwin((s) => s.estateFeedTargetTempC);
  const current = useTwin((s) => s.estateFeedCurrentTempC);
  const adjust = useTwin((s) => s.adjustEstateFeed);
  const [min, max] = RANGES.estateFeedTempC;
  return (
    <Panel title={t.target.title}>
      <div className="stepper">
        <button type="button" className="icon-btn" onClick={() => adjust(-1)} disabled={target <= min} aria-label={t.target.lower}>
          <Minus size={18} />
        </button>
        <output aria-live="polite">{target}<small>°C</small></output>
        <button type="button" className="icon-btn" onClick={() => adjust(1)} disabled={target >= max} aria-label={t.target.raise}>
          <Plus size={18} />
        </button>
      </div>
      <p className="note">{t.target.note(current.toFixed(1))}</p>
    </Panel>
  );
}
