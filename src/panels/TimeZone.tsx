import { useState } from 'react';
import { ChevronRight, Pause, Play } from 'lucide-react';
import { useCopy } from '../i18n';
import { seasonForQuarter, selectSeason } from '../state/selectors';
import { initialTwinState, useTwin, type Quarter } from '../state/twinStore';
import { thermalCss } from '../ui/heat';
import { chartYears, tempIn } from './quarterLog';
import { QUARTER_MS, usePlay } from './usePlay';

const QUARTERS: Quarter[] = [1, 2, 3, 4];
/** Fixed, so that a rise looks the same whenever it happens. The simulation stays inside it. */
const LOW_C = 22, HIGH_C = 31;
/** Where the line runs, in percent of the chart's height: room for a value above, the names below. */
const TOP = 30, BASE = 70;
const yOf = (c: number) => BASE - ((Math.min(HIGH_C, Math.max(LOW_C, c)) - LOW_C) / (HIGH_C - LOW_C)) * (BASE - TOP);

/** The time bar where there is room: two years of quarters, and the tunnel temperature in each. */
export function TimeZone() {
  const t = useCopy();
  const year = useTwin((s) => s.fiscalYear);
  const quarter = useTwin((s) => s.quarter);
  const season = useTwin(selectSeason);
  const advance = useTwin((s) => s.advanceQuarter);
  useTwin((s) => s.operationalHistory); // starting again in the same quarter also redraws
  const [playing, setPlaying] = useState(false);
  usePlay(playing);

  const slots = chartYears(year, initialTwinState.fiscalYear).flatMap((y) => QUARTERS.map((q) => ({
    y, q, tempC: tempIn(y, q), state: y === year && q === quarter ? 'now' : y < year || (y === year && q < quarter) ? 'past' : 'next',
  })));
  const known = slots.flatMap((s, i) => (s.tempC === undefined ? [] : [{ x: ((i + 0.5) / slots.length) * 100, y: yOf(s.tempC) }]));

  return (
    <section className="zone panel" aria-label={t.time.label}>
      <button type="button" className="time__play" onClick={() => setPlaying((p) => !p)} aria-label={playing ? t.time.pause : t.time.play}>
        {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
      </button>
      <div className="zone__now" aria-live="polite"><strong>{t.time.year(year)}</strong><span>{t.seasons[season]}</span></div>
      <p className="zone__what">{t.metrics.temperature}</p>
      <ol className="zone__chart" aria-label={t.metrics.temperature}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={known.map((p) => `${p.x},${p.y}`).join(' ')} />
        </svg>
        {slots.map((s) => (
          <li key={`${s.y}-${s.q}`} data-state={s.state} title={`${t.time.year(s.y)} Q${s.q} · ${t.seasons[seasonForQuarter(s.q)]}`} aria-current={s.state === 'now' ? 'step' : undefined}>
            {s.state === 'now' && playing && <i key={`${year}-${quarter}`} className="zone__fill" style={{ animationDuration: `${QUARTER_MS}ms` }} />}
            {s.q === 1 && <small className="zone__year">{t.time.year(s.y)}</small>}
            {s.tempC !== undefined && (
              <>
                <b className="num" style={{ top: `${yOf(s.tempC)}%` }}>{s.tempC.toFixed(1)}°</b>
                <i className="zone__dot" style={{ top: `${yOf(s.tempC)}%`, background: thermalCss(s.tempC) }} />
              </>
            )}
            <span>Q{s.q} <em>{t.seasons[seasonForQuarter(s.q)]}</em></span>
          </li>
        ))}
      </ol>
      <button type="button" className="btn" onClick={advance}>{t.time.next} <ChevronRight size={16} /></button>
    </section>
  );
}
