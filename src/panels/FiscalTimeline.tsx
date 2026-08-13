import { useTwin } from '../state/twinStore';
import { SEASON_LABELS, seasonForQuarter, selectSeason } from '../state/selectors';
import { Module } from '../ui/layout';
import { VisuallyHidden } from '../ui/layout';

const QUARTERS = [1, 2, 3, 4] as const;

/**
 * Fiscal Timeline — fiscal year, Q1–Q4, season, manual advance.
 *
 * Manual only: intra-quarter progress is deliberately NOT in TwinState v2
 * (SPEC §2d, deferred SimulationClock concern), so no progress bar and no
 * auto-advance timer are implemented.
 */
export function FiscalTimeline() {
  const fiscalYear = useTwin((s) => s.fiscalYear);
  const quarter = useTwin((s) => s.quarter);
  const season = useTwin(selectSeason);
  const advanceQuarter = useTwin((s) => s.advanceQuarter);

  return (
    <Module id="timeline" label="Fiscal Timeline" meta={SEASON_LABELS[season]}>
      <p className="tl__year">Fiscal year {fiscalYear}</p>
      <ol className="tl__quarters">
        {QUARTERS.map((q) => (
          <li
            key={q}
            className="tl__q"
            data-current={q === quarter || undefined}
            aria-current={q === quarter ? 'step' : undefined}
          >
            <span className="mono">Q{q}</span>
            <VisuallyHidden> {SEASON_LABELS[seasonForQuarter(q)]}</VisuallyHidden>
          </li>
        ))}
      </ol>
      <button type="button" className="tl__advance" onClick={advanceQuarter}>
        Advance quarter
      </button>
    </Module>
  );
}
