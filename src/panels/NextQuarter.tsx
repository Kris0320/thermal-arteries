import { ChevronRight } from 'lucide-react';
import { useCopy } from '../i18n';
import { seasonForQuarter } from '../state/selectors';
import { useTwin, type Quarter } from '../state/twinStore';
import { Step } from '../ui/primitives';
import { useGuide } from './guide';

/** Step two: time only moves when this is pressed. Solid white once a goal has been picked. */
export function NextQuarter({ wide = false }: { wide?: boolean }) {
  const t = useCopy();
  const quarter = useTwin((s) => s.quarter);
  const advance = useTwin((s) => s.advanceQuarter);
  const lit = useGuide((s) => s.at === 2);
  const name = (q: number) => t.seasons[seasonForQuarter(q as Quarter)];
  return (
    <button type="button" className={wide ? 'btn next next--wide' : 'btn next'} data-lit={lit || undefined} onClick={advance}>
      {wide && <Step n={2} />}
      <span>{t.time.next}</span>
      {wide && <small>{t.guide.from(name(quarter), name((quarter % 4) + 1))}</small>}
      <ChevronRight size={16} aria-hidden="true" />
    </button>
  );
}
