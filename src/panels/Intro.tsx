import { X } from 'lucide-react';
import { useCopy } from '../i18n';
import { Step } from '../ui/primitives';
import { useGuide } from './guide';

/** What this is, and the three steps. Leaves after the first quarter. */
export function Intro() {
  const t = useCopy();
  const open = useGuide((s) => s.intro);
  const at = useGuide((s) => s.at);
  const close = useGuide((s) => s.closeIntro);
  if (!open) return null;
  return (
    <aside className="intro">
      <strong>{t.guide.line}</strong>
      <ol>{t.guide.steps.map((s, i) => <li key={s} aria-current={at === i + 1 ? 'step' : undefined}><Step n={i + 1} />{s}</li>)}</ol>
      <button type="button" onClick={close} aria-label={t.close}><X size={15} /></button>
    </aside>
  );
}
