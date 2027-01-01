import { useCallback, useEffect, useState } from 'react';
import { useCopy } from '../i18n';
import { useTwin } from '../state/twinStore';
import { seasonForQuarter } from '../state/selectors';
import { Panel } from '../ui/primitives';
import { changesIn } from './quarterLog';

export function OperationalHistory() {
  const t = useCopy();
  const history = useTwin((s) => s.operationalHistory);
  const [list, setList] = useState<HTMLOListElement | null>(null);
  // Older records below the edge: the foot of the list fades until the end is reached.
  const [more, setMore] = useState(false);
  const measure = useCallback(() => {
    if (list) setMore(list.scrollHeight - list.scrollTop - list.clientHeight > 1);
  }, [list]);
  useEffect(() => {
    if (!list) return;
    const watch = new ResizeObserver(measure);
    watch.observe(list);
    return () => watch.disconnect();
  }, [list, measure]);
  useEffect(measure, [history, t, measure]);
  return (
    <Panel title={t.history.title} className="history quiet">
      {history.length === 0 ? (
        <p className="note">{t.history.empty}</p>
      ) : (
        <ol ref={setList} onScroll={measure} data-more={more || undefined} className="hist" tabIndex={0} aria-label={t.history.title}>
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
