import { createContext, useContext, useRef, type ReactNode } from 'react';
import { PanelLeft, PanelRight } from 'lucide-react';
import { useCopy } from '../i18n';
import { hideTip } from '../scene/tips';

export type SideName = 'left' | 'right';
const ICON = { left: PanelLeft, right: PanelRight };

/** Set only inside a side that can be put away: the phone's sheet has its own handle. */
const Fold = createContext<{ side: SideName; close: () => void } | null>(null);

/** In the head of a side's first panel. */
export function FoldButton() {
  const t = useCopy();
  const fold = useContext(Fold);
  if (!fold) return null;
  const Icon = ICON[fold.side];
  return (
    <button type="button" className="fold" onClick={fold.close} aria-label={t.sides.hide[fold.side]} title={t.sides.hide[fold.side]}>
      <Icon size={17} aria-hidden="true" />
    </button>
  );
}

/** A column of panels. Put away, it leaves a button with its name in the same corner. */
export function Side({ side, open, onOpen, children }: { side: SideName; open: boolean; onOpen: (open: boolean) => void; children: ReactNode }) {
  const t = useCopy();
  const column = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const Icon = ICON[side];
  // The button that was pressed goes away, so the focus moves to the one that replaces it.
  const set = (next: boolean) => {
    hideTip();
    onOpen(next);
    requestAnimationFrame(() => (next ? column.current?.querySelector<HTMLElement>('.fold') : button.current)?.focus({ preventScroll: true }));
  };
  return (
    <>
      {/* Hidden, not unmounted, so that its scroll position survives. */}
      <div ref={column} id={`side-${side}`} className={`side side--${side}`} hidden={!open}>
        <Fold.Provider value={{ side, close: () => set(false) }}>{children}</Fold.Provider>
      </div>
      {!open && (
        <button ref={button} type="button" className={`btn btn--float unfold unfold--${side}`} aria-expanded={false} onClick={() => set(true)} title={t.sides.show[side]}>
          <Icon size={16} aria-hidden="true" /> {t.sides.name[side]}
        </button>
      )}
    </>
  );
}
