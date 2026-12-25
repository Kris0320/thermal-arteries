import { Check, TriangleAlert, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { DESIGN_RULES, type RuleId } from '../content/designRules';
import { useCopy, useLang } from '../i18n';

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
  const t = useCopy();
  const lang = useLang((s) => s.lang);
  const c = DESIGN_RULES[lang];
  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);
  return (
    <dialog ref={ref} className="drawer" aria-labelledby="rules-title" onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="drawer__body">
        <header>
          <h2 id="rules-title">{t.actions.rules}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t.close}><X size={18} /></button>
        </header>
        <div className="drawer__scroll" tabIndex={0} role="region" aria-labelledby="rules-title">
          <p className="drawer__intro">{c.intro}</p>
          <h3>{c.colours}</h3>
          <ul className="rules">
            {c.rules.map((r) => (
              <li key={r.id}>
                <Sample id={r.id} />
                <div><strong>{r.means}</strong><p>{lang === 'zh' ? `${r.colour}。${r.shape}。` : `${r.colour}. ${r.shape}.`}</p></div>
              </li>
            ))}
          </ul>
          <p className="note">{c.exceptions}</p>
          <h3>{c.why}</h3>
          <dl className="reasons">
            {c.decisions.map((d) => <div key={d.title}><dt>{d.title}</dt><dd>{d.text}</dd></div>)}
          </dl>
        </div>
      </div>
    </dialog>
  );
}
