import { Maximize, Minus, Plus } from 'lucide-react';
import { useCopy } from '../i18n';
import { view, type ViewCommand } from '../scene/view';

const ITEMS: { command: ViewCommand; icon: typeof Plus }[] = [
  { command: 'in', icon: Plus },
  { command: 'out', icon: Minus },
  { command: 'home', icon: Maximize },
];

/** Same stack as on any map: closer, further, everything. */
export function ViewControls() {
  const t = useCopy();
  return (
    <div className="view" role="group" aria-label={t.view.label}>
      {ITEMS.map((i) => (
        <button key={i.command} type="button" aria-label={t.view[i.command]} title={t.view[i.command]} onClick={() => { view.command = i.command; }}>
          <i.icon size={17} />
        </button>
      ))}
    </div>
  );
}
