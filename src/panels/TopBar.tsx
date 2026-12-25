import { useEffect, useState } from 'react';
import { ChevronRight, Info, Palette, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useTwin } from '../state/twinStore';
import { DesignRules } from './DesignRules';
import { SEASON_LABELS, seasonForQuarter, selectSeason } from '../state/selectors';

const QUARTERS = [1, 2, 3, 4] as const;
/** The source demo runs at about eight seconds a quarter. */
const QUARTER_MS = 8000;

function Timeline() {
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
    <section className="time panel" aria-label="Timeline">
      <button
        type="button"
        className="time__play"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? 'Pause simulation' : 'Play simulation'}
      >
        {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
      </button>
      <div className="time__now" aria-live="polite">
        <strong>Year {year}</strong>
        <span>{SEASON_LABELS[season]}</span>
      </div>
      <ol className="time__track">
        {QUARTERS.map((q) => (
          <li
            key={q}
            data-state={q < quarter ? 'past' : q === quarter ? 'now' : 'next'}
            aria-current={q === quarter ? 'step' : undefined}
          >
            <span className="time__bar">
              {q === quarter && (
                <i key={`${year}-${q}-${playing}`} className={playing ? 'is-playing' : ''} style={{ animationDuration: `${QUARTER_MS}ms` }} />
              )}
            </span>
            Q{q} <em>{SEASON_LABELS[seasonForQuarter(q)]}</em>
          </li>
        ))}
      </ol>
      <button type="button" className="btn" onClick={advance}>
        Next quarter <ChevronRight size={16} />
      </button>
    </section>
  );
}

function About({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="about panel" role="dialog" aria-label="About this prototype">
      <button type="button" className="icon-btn about__close" onClick={onClose} aria-label="Close" autoFocus>
        <X size={18} />
      </button>
      <h2>About this prototype</h2>
      <p>
        The London Underground gives off heat all year. Thermal Arteries imagines an operator who can store that heat,
        or send it to farms and homes.
      </p>
      <p>
        This is a speculative student project from the Royal College of Art. It is not made by or connected with
        Transport for London.
      </p>
      <ul>
        <li>All figures are simulated. Only one network temperature is modelled; the differences between pipes are illustrative.</li>
        <li>The surrounding buildings, the main road and most trees are real, looking north-west from Bermondsey, from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>. Heights missing there, and all tree sizes, are estimated.</li>
        <li>On the cut block, the farms, estate, terraced houses and two side lanes are drawn for this prototype. The tunnels, heat network and heat battery are fictional, and the ground layers are approximate.</li>
        <li>Closed, everything shares one scale. Opening the layers enlarges the gaps between them, and moves the heat battery to its own level.</li>
        <li>In the original demo, the Revenue goal does not say where heat goes. Sending it to the farms is our reading.</li>
        <li>Turning autopilot off is an addition made for this prototype.</li>
      </ul>
    </div>
  );
}

export function TopBar() {
  const reset = useTwin((s) => s.reset);
  const [about, setAbout] = useState(false);
  const [rules, setRules] = useState(false);
  return (
    <header className="top">
      <div className="brand">
        <h1>Thermal Arteries</h1>
        <p>
          Underground heat network, London
        </p>
      </div>
      <Timeline />
      <div className="top__actions">
        <button type="button" className="icon-btn btn--float" onClick={reset} aria-label="Start again" title="Start again">
          <RotateCcw size={16} />
        </button>
        <button type="button" className="btn btn--float" aria-haspopup="dialog" onClick={() => { setAbout(false); setRules(true); }}>
          <Palette size={16} /> Design rules
        </button>
        <button type="button" className="btn btn--float" onClick={() => setAbout((a) => !a)} aria-expanded={about}>
          <Info size={16} /> About
        </button>
        <DesignRules open={rules} onClose={() => setRules(false)} />
        {about && <About onClose={() => setAbout(false)} />}
      </div>
    </header>
  );
}
