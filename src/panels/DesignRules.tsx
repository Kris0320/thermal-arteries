import { Check, TriangleAlert, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { DECISIONS, EXCEPTIONS, INTRO, RULES, type RuleId } from '../content/designRules';

/** Each rule drawn as it looks in use. */
function Sample({ id }: { id: RuleId }) {
  return (
    <span className="sample" data-rule={id} aria-hidden="true">
      {id === 'white' && <Check size={16} />}
      {id === 'alert' && <TriangleAlert size={18} />}
      {id === 'flow' && <><i /><i /><i /></>}
      {(id === 'good' || id === 'plain') && <i />}
    </span>
  );
}

/** Drawer from the right. A native dialog keeps focus inside and closes on Esc. */
export function DesignRules({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);
  return (
    <dialog ref={ref} className="drawer" aria-labelledby="rules-title" onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="drawer__body">
        <header>
          <h2 id="rules-title">Design rules</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        <div className="drawer__scroll" tabIndex={0} role="region" aria-labelledby="rules-title">
          <p className="drawer__intro">{INTRO}</p>
          <h3>Colours and shapes</h3>
          <ul className="rules">
            {RULES.map((r) => (
              <li key={r.id}>
                <Sample id={r.id} />
                <div><strong>{r.means}</strong><p>{r.colour}. {r.shape}.</p></div>
              </li>
            ))}
          </ul>
          <p className="note">{EXCEPTIONS}</p>
          <h3>Why it looks this way</h3>
          <dl className="reasons">
            {DECISIONS.map((d) => <div key={d.title}><dt>{d.title}</dt><dd>{d.text}</dd></div>)}
          </dl>
        </div>
      </div>
    </dialog>
  );
}
