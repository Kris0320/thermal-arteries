import { useRef, type KeyboardEvent } from 'react';
import { Building2, PoundSterling, Sprout, TrainFront } from 'lucide-react';
import { useCopy } from '../i18n';
import { useTwin, type OperatingDirective } from '../state/twinStore';
import { destinationForDirective, selectDirectiveActive, selectHeatDestination } from '../state/selectors';
import { Panel } from '../ui/primitives';
import { FoldButton } from './Side';

const OPTIONS: { value: OperatingDirective; icon: typeof Sprout }[] = [
  { value: 'passenger_priority', icon: TrainFront },
  { value: 'farm_supply', icon: Sprout },
  { value: 'housing_supply', icon: Building2 },
  { value: 'revenue_priority', icon: PoundSterling },
];

export function Directives() {
  const t = useCopy();
  const directive = useTwin((s) => s.directive);
  const ato = useTwin((s) => s.atoEnabled);
  const active = useTwin(selectDirectiveActive);
  const destination = useTwin(selectHeatDestination);
  const setDirective = useTwin((s) => s.setDirective);
  const full = useTwin((s) => s.heatBatteryChargePct >= 100) && destination === 'battery';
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
    <Panel title={t.goals.title} aside={<FoldButton />}>
      <div className="goals" role="radiogroup" aria-label={t.goals.label} data-held={!active || undefined}>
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
                <strong>{t.goals.names[o.value]}</strong>
                <small>{t.goals.to[destinationForDirective(o.value)]}</small>
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" role="switch" aria-checked={ato} className="switch" onClick={toggleAto}>
        <span>{t.goals.autopilot}</span>
        <i aria-hidden="true" />
      </button>
      <p className="note" aria-live="polite">{(full ? t.goals.full : t.goals.now[destination]).map((part, i) => typeof part === 'string' ? part : (
        <button key={i} type="button" className="place" aria-pressed={selected === part.id} onClick={() => select(selected === part.id ? null : part.id)}>{part.name}</button>
      ))}</p>
    </Panel>
  );
}
