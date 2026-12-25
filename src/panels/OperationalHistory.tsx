import { useTwin } from '../state/twinStore';
import { formatHistoryPeriod } from '../state/selectors';
import { Panel } from '../ui/primitives';
import { STATUS_PLAIN } from './labels';

export function OperationalHistory() {
  const history = useTwin((s) => s.operationalHistory);
  return (
    <Panel title="Past quarters" className="history">
      {history.length === 0 ? (
        <p className="note">Nothing recorded yet.</p>
      ) : (
        <ol className="hist" tabIndex={0} aria-label="Past quarters">
          {history.map((e, i) => (
            <li key={`${e.fiscalYear}-${e.quarter}-${i}`}>
              <span>{formatHistoryPeriod(e)}<small>{STATUS_PLAIN[e.status]}</small></span>
              <b>{e.revenueDeltaGbp > 0 ? `+£${e.revenueDeltaGbp.toLocaleString('en-GB')}` : '£0'}</b>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
