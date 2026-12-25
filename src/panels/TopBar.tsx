import { useEffect, useState } from 'react';
import { ChevronRight, Info, Palette, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useCopy, useLang } from '../i18n';
import { useTwin } from '../state/twinStore';
import { hideTip, showTip } from '../scene/tips';
import { DesignRules } from './DesignRules';
import { seasonForQuarter, selectSeason } from '../state/selectors';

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

export function About({ onClose }: { onClose: () => void }) {
  const t = useCopy();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="about panel" role="dialog" aria-label={t.about.title}>
      <button type="button" className="icon-btn about__close" onClick={onClose} aria-label={t.close} autoFocus>
        <X size={18} />
      </button>
      <h2>{t.about.title}</h2>
      {t.about.paragraphs.map((p) => <p key={p}>{p}</p>)}
      <ul>
        <li>{t.about.figures}</li>
        <li>{t.about.source[0]}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{t.about.source[1]}</a>{t.about.source[2]}</li>
        {t.about.notes.map((n) => <li key={n}>{n}</li>)}
      </ul>
    </div>
  );
}

export function TopBar() {
  const t = useCopy();
  const lang = useLang((s) => s.lang);
  const setLang = useLang((s) => s.setLang);
  const reset = useTwin((s) => s.reset);
  const [about, setAbout] = useState(false);
  const [rules, setRules] = useState(false);
  return (
    <header className="top">
      <div className="brand">
        <h1>Thermal Arteries</h1>
        <p>
          {t.tagline}
        </p>
      </div>
      <Timeline />
      <div className="top__actions">
        {/* Named in the language it leads to, so its reader can find it. */}
        <button type="button" className="btn btn--float" lang={lang === 'en' ? 'zh-CN' : 'en'} title={t.switchLanguage} onClick={() => setLang(lang === 'en' ? 'zh' : 'en')}>
          {lang === 'en' ? '中文' : 'EN'}
        </button>
        <button type="button" className="icon-btn btn--float" onClick={reset} aria-label={t.actions.reset} title={t.actions.reset}>
          <RotateCcw size={16} />
        </button>
        <button type="button" className="btn btn--float" aria-haspopup="dialog" onClick={() => { setAbout(false); setRules(true); }}>
          <Palette size={16} /> {t.actions.rules}
        </button>
        <button type="button" className="btn btn--float btn--about" onClick={() => setAbout((a) => !a)} aria-expanded={about} aria-label={t.actions.about} title={t.actions.about}>
          <Info size={16} /> <span>{t.actions.about}</span>
        </button>
        <DesignRules open={rules} onClose={() => setRules(false)} />
        {about && <About onClose={() => setAbout(false)} />}
      </div>
    </header>
  );
}
