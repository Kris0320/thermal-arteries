import { Fragment, useRef, useState, type KeyboardEvent } from 'react';
import { Building2, ChevronDown, Minus, Plus, PoundSterling, Sprout, TrainFront, TriangleAlert } from 'lucide-react';
import { useCopy } from '../i18n';
import { RANGES } from '../sim/model';
import { useTwin, type OperatingDirective } from '../state/twinStore';
import { selectDirectiveActive, selectHeatDestination } from '../state/selectors';
import { Panel } from '../ui/primitives';
import { FoldButton } from './Side';
import { afterQuarter, changeBetween, ownEffect, readingsOf, useGuide } from './guide';
import { NextQuarter } from './NextQuarter';

const OPTIONS: { value: OperatingDirective; icon: typeof Sprout }[] = [
  { value: 'passenger_priority', icon: TrainFront },
  { value: 'farm_supply', icon: Sprout },
  { value: 'housing_supply', icon: Building2 },
  { value: 'revenue_priority', icon: PoundSterling },
];

/** What the next quarter brings under this goal, read before it is picked. */
function Effects({ goal }: { goal: OperatingDirective }) {
  const t = useCopy();
  const now = useTwin();
  const then = afterQuarter(now, goal);
  const by = changeBetween(readingsOf(now), readingsOf(then));
  const own = ownEffect(now, then, goal);
  return (
    <span className="effects">
      {own && <span className="effects__own">{t.guide.effects[own.what]} <b>{own.done ? t.guide.done[own.what] : own.by}</b></span>}
      <span>{t.guide.effects.temperature} <b>{by.temperature}</b></span>
      {then.gridStatus === 'load_shedding'
        ? <span data-alert><TriangleAlert size={12} aria-hidden="true" /> {t.guide.effects.shedding}</span>
        : <span>{t.guide.effects.reserves} <b>{by.reserves}</b></span>}
    </span>
  );
}

/** Only with the goal it belongs to. */
function HomesTarget() {
  const t = useCopy();
  const target = useTwin((s) => s.estateFeedTargetTempC);
  const adjust = useTwin((s) => s.adjustEstateFeed);
  const chose = useGuide((s) => s.chose);
  const [min, max] = RANGES.estateFeedTempC;
  const by = (n: number) => () => { adjust(n); chose(); };
  return (
    <div className="homes" role="group" aria-label={t.target.title}>
      <span>{t.target.title}</span>
      <button type="button" className="icon-btn" onClick={by(-1)} disabled={target <= min} aria-label={t.target.lower}><Minus size={15} /></button>
      <output className="num" aria-live="polite">{target}°C</output>
      <button type="button" className="icon-btn" onClick={by(1)} disabled={target >= max} aria-label={t.target.raise}><Plus size={15} /></button>
    </div>
  );
}

function MoreSettings() {
  const t = useCopy();
  const ato = useTwin((s) => s.atoEnabled);
  const destination = useTwin(selectHeatDestination);
  const full = useTwin((s) => s.heatBatteryChargePct >= 100) && destination === 'battery';
  const toggleAto = useTwin((s) => s.toggleAto);
  const selected = useTwin((s) => s.selectedAssetId);
  const select = useTwin((s) => s.selectAsset);
  const chose = useGuide((s) => s.chose);
  const [open, setOpen] = useState(false);
  // Off, nothing moves: the switch that brings it back has to be in view.
  const shown = open || !ato;
  return (
    <div className="more">
      <button type="button" className="more__head" aria-expanded={shown} disabled={!ato} onClick={() => setOpen(!open)}>
        <span>{t.goals.more}</span>
        {!shown && <span>{t.goals.autopilot} · {ato ? t.goals.on : t.goals.off}</span>}
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {shown && (
        <>
          <button type="button" role="switch" aria-checked={ato} className="switch" onClick={() => { toggleAto(); setOpen(true); chose(); }}>
            <span>{t.goals.autopilot}</span>
            <i aria-hidden="true" />
          </button>
          <p className="note" aria-live="polite">{(full ? t.goals.full : t.goals.now[destination]).map((part, i) => typeof part === 'string' ? part : (
            <button key={i} type="button" className="place" aria-pressed={selected === part.id} onClick={() => select(selected === part.id ? null : part.id)}>{part.name}</button>
          ))}</p>
        </>
      )}
    </div>
  );
}

/** Step one, and right below it step two. */
export function Directives() {
  const t = useCopy();
  const directive = useTwin((s) => s.directive);
  const active = useTwin(selectDirectiveActive);
  const setDirective = useTwin((s) => s.setDirective);
  const chose = useGuide((s) => s.chose);
  const setOver = useGuide((s) => s.setOver);
  const intro = useGuide((s) => s.intro);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const pick = (d: OperatingDirective) => { setDirective(d); chose(); };
  const onKey = (i: number) => (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const n = (i + step + OPTIONS.length) % OPTIONS.length;
    pick(OPTIONS[n].value);
    refs.current[n]?.focus();
  };

  return (
    <Panel step={1} title={t.goals.title} aside={<FoldButton />} className="decide">
      {intro && <p className="note decide__hint">{t.guide.phone}</p>}
      <div className="goals" role="radiogroup" aria-label={t.goals.label} data-held={!active || undefined}>
        {OPTIONS.map((o, i) => {
          const on = o.value === directive;
          return (
            <Fragment key={o.value}>
              <button
                ref={(el) => void (refs.current[i] = el)}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                className="goal"
                onKeyDown={onKey(i)}
                onClick={() => pick(o.value)}
                onPointerEnter={(e) => { if (e.pointerType !== 'touch') setOver(o.value); }}
                onPointerLeave={() => setOver(null)}
              >
                <span className="goal__icon"><o.icon size={19} /></span>
                <span className="goal__text">
                  <span className="goal__name"><strong>{t.goals.names[o.value]}</strong> <small>→ {t.goals.short[o.value]}</small></span>
                  <Effects goal={o.value} />
                </span>
              </button>
              {on && o.value === 'housing_supply' && <HomesTarget />}
            </Fragment>
          );
        })}
      </div>
      <NextQuarter wide />
      <MoreSettings />
    </Panel>
  );
}
