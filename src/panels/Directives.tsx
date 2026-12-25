import { useRef, type KeyboardEvent } from 'react';
import { Building2, Check, PoundSterling, Sprout, Users } from 'lucide-react';
import { useTwin, type OperatingDirective } from '../state/twinStore';
import { destinationForDirective, selectDirectiveActive, selectHeatDestination } from '../state/selectors';
import { Panel } from '../ui/primitives';
import { DESTINATION_LABELS, DESTINATION_NOTES } from './labels';

const OPTIONS: { value: OperatingDirective; name: string; icon: typeof Users }[] = [
  { value: 'passenger_priority', name: 'Cool the trains', icon: Users },
  { value: 'farm_supply', name: 'Grow food', icon: Sprout },
  { value: 'housing_supply', name: 'Heat homes', icon: Building2 },
  { value: 'revenue_priority', name: 'Earn revenue', icon: PoundSterling },
];

export function Directives() {
  const directive = useTwin((s) => s.directive);
  const ato = useTwin((s) => s.atoEnabled);
  const active = useTwin(selectDirectiveActive);
  const destination = useTwin(selectHeatDestination);
  const setDirective = useTwin((s) => s.setDirective);
  const toggleAto = useTwin((s) => s.toggleAto);
  const selected = useTwin((s) => s.selectedAssetId);
  const select = useTwin((s) => s.selectAsset);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (i: number) => (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const n = (i + step + OPTIONS.length) % OPTIONS.length;
    setDirective(OPTIONS[n].value);
    refs.current[n]?.focus();
  };

  return (
    <Panel title="Where should the heat go?">
      <div className="goals" role="radiogroup" aria-label="Operating goal" data-held={!active || undefined}>
        {OPTIONS.map((o, i) => {
          const on = o.value === directive;
          return (
            <button
              key={o.value}
              ref={(el) => void (refs.current[i] = el)}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              className="goal"
              onKeyDown={onKey(i)}
              onClick={() => setDirective(o.value)}
            >
              <span className="goal__icon"><o.icon size={19} /></span>
              <span>
                <strong>{o.name}</strong>
                <small>{DESTINATION_LABELS[destinationForDirective(o.value)]}</small>
              </span>
              <Check className="goal__check" size={18} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <button type="button" role="switch" aria-checked={ato} className="switch" onClick={toggleAto}>
        <span>Autopilot</span>
        <i aria-hidden="true" />
      </button>
      <p className="note" aria-live="polite">{DESTINATION_NOTES[destination].map((part, i) => typeof part === 'string' ? part : (
        <button key={i} type="button" className="place" aria-pressed={selected === part.id} onClick={() => select(selected === part.id ? null : part.id)}>{part.name}</button>
      ))}</p>
    </Panel>
  );
}
