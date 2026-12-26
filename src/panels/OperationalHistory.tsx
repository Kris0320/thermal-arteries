import { useCopy } from '../i18n';
import { useTwin } from '../state/twinStore';
import { seasonForQuarter } from '../state/selectors';
import { Panel } from '../ui/primitives';
import { changesIn } from './quarterLog';

export function OperationalHistory() {
  const t = useCopy();
  const history = useTwin((s) => s.operationalHistory);
  return (
    <Panel title={t.history.title} className="history quiet">
      {history.length === 0 ? (
        <p className="note">{t.history.empty}</p>
      ) : (
        <ol className="hist" tabIndex={0} aria-label={t.history.title}>
          {history.map((e, i) => (
            <li key={`${e.fiscalYear}-${e.quarter}-${i}`}>
              <span>{t.history.period(e.fiscalYear, e.quarter, t.seasons[seasonForQuarter(e.quarter)])}<small>{t.history.status[e.status]}</small>
                {changesIn(e).length > 0 && <small className="hist__moved">{changesIn(e).map((c) => `${t.history.moved[c.what]} ${c.by}`).join(' · ')}</small>}
              </span>
              <b>{e.revenueDeltaGbp > 0 ? `+£${e.revenueDeltaGbp.toLocaleString('en-GB')}` : '£0'}</b>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
