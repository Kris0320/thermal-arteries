import { useEffect, useState } from 'react';
import { ChevronRight, Pause, Play } from 'lucide-react';
import { useCopy } from '../i18n';
import { hideTip, showTip } from '../scene/tips';
import { seasonForQuarter, selectSeason } from '../state/selectors';
import { useTwin } from '../state/twinStore';

const QUARTERS = [1, 2, 3, 4] as const;
/** The source demo runs at about eight seconds a quarter. */
const QUARTER_MS = 8000;

export function Timeline() {
  const t = useCopy();
  const year = useTwin((s) => s.fiscalYear);
  const quarter = useTwin((s) => s.quarter);
  const season = useTwin(selectSeason);
  const advance = useTwin((s) => s.advanceQuarter);
  const [playing, setPlaying] = useState(false);

  // One timer per quarter, so stepping by hand restarts the count.
  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(advance, QUARTER_MS);
    return () => window.clearTimeout(t);
  }, [playing, year, quarter, advance]);

  return (
    <section className="time panel" aria-label={t.time.label}>
      <button
        type="button"
        className="time__play"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? t.time.pause : t.time.play}
      >
        {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
      </button>
      <div className="time__now" aria-live="polite">
        <strong>{t.time.year(year)}</strong>
        <span>{t.seasons[season]}</span>
      </div>
      <ol className="time__track" onPointerLeave={hideTip}>
        {QUARTERS.map((q) => (
          <li
            key={q}
            data-state={q < quarter ? 'past' : q === quarter ? 'now' : 'next'}
            aria-current={q === quarter ? 'step' : undefined}
            onPointerEnter={(e) => { if (e.pointerType !== 'touch') showTip({ id: `q${q}`, by: e.currentTarget.getBoundingClientRect() }); }}
          >
            <span className="time__bar">
              {q === quarter && (
                <i key={`${year}-${q}-${playing}`} className={playing ? 'is-playing' : ''} style={{ animationDuration: `${QUARTER_MS}ms` }} />
              )}
            </span>
            Q{q} <em>{t.seasons[seasonForQuarter(q)]}</em>
          </li>
        ))}
      </ol>
      <button type="button" className="btn" onClick={advance}>
        {t.time.next} <ChevronRight size={16} />
      </button>
    </section>
  );
}
