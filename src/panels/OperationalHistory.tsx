import { useTwin } from '../state/twinStore';
import { STATUS_LABELS, formatHistoryPeriod } from '../state/selectors';
import { Module, VisuallyHidden } from '../ui/layout';

/**
 * Operational History — one record per entry, two lines:
 *
 *   Y10 Q3 · Summer                    +£1,643
 *   Sub-Surface Stabilisation
 *
 * Two lines rather than three columns: the status labels ("Sub-Surface
 * Stabilisation") cannot share a 300–340px rail with a period and a currency
 * figure without the three running together. The status therefore gets the
 * full row width instead of being abbreviated to fit.
 *
 * The simulation keeps at most six rows (`sim/model.ts` slices to 6), so this
 * module is designed for a short ledger and must not imply a longer one.
 * A £0 delta (an ATO-off quarter, or the seeded Y9 Q4 row) renders as "—"
 * rather than a misleading zero.
 */
export function OperationalHistory() {
  const history = useTwin((s) => s.operationalHistory);

  return (
    <Module id="history" label="Operational History" meta={`${history.length} recorded`}>
      {history.length === 0 ? (
        <p className="mono empty">No completed quarters recorded.</p>
      ) : (
        <ol className="hist">
          {history.map((entry, i) => (
            <li className="hist__record" key={`${entry.fiscalYear}-${entry.quarter}-${i}`}>
              <div className="hist__line">
                <span className="mono hist__period">{formatHistoryPeriod(entry)}</span>
                <span className="mono hist__delta">
                  <VisuallyHidden>Revenue change </VisuallyHidden>
                  {entry.revenueDeltaGbp > 0 ? (
                    `+£${entry.revenueDeltaGbp.toLocaleString()}`
                  ) : (
                    <>
                      <VisuallyHidden>none</VisuallyHidden>
                      <span aria-hidden="true">—</span>
                    </>
                  )}
                </span>
              </div>
              <div className="hist__status">{STATUS_LABELS[entry.status]}</div>
            </li>
          ))}
        </ol>
      )}
    </Module>
  );
}
