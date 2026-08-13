import { useTwin } from '../state/twinStore';
import { SEASON_LABELS, seasonForQuarter, selectSeason } from '../state/selectors';
import { Module, VisuallyHidden } from '../ui/layout';
import { StatusChip } from '../ui/primitives';
import { ActionButton } from '../ui/controls';

const QUARTERS = [1, 2, 3, 4] as const;

/**
 * Fiscal Timeline — fiscal year, Q1–Q4, season, manual advance.
 *
 * The season chip is NEUTRAL: a season is a time label, not a measured state.
 * (The baseline's green filled badge implied "good", which it never meant.)
 * Heat is communicated by Core Ambient Temperature, which actually measures it.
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
    <Module
      id="timeline"
      label="Fiscal Timeline"
      meta={<StatusChip>{SEASON_LABELS[season]}</StatusChip>}
    >
      <p className="tl__year">Fiscal year {fiscalYear}</p>
      <ol className="tl__quarters">
        {QUARTERS.map((q) => (
          <li
            key={q}
            className="tl__q"
            data-current={q === quarter || undefined}
            aria-current={q === quarter ? 'step' : undefined}
          >
            Q{q}
            <VisuallyHidden> {SEASON_LABELS[seasonForQuarter(q)]}</VisuallyHidden>
          </li>
        ))}
      </ol>
      <ActionButton className="tl__advance" onClick={advanceQuarter}>
        Advance quarter
      </ActionButton>
    </Module>
  );
}
