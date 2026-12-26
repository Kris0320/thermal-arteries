// ── Shared presentation pieces. No store access. ──────────────────────────
import { useId, type ReactNode } from 'react';

export type Tone = 'heat' | 'good' | 'alert' | 'plain';

/** `01 |` before a name. The order is also the reading order, so it is not read out. */
export const Step = ({ n }: { n: number }) => <span className="step num" aria-hidden="true">0{n}</span>;

export function Panel({
  title,
  step,
  aside,
  className = '',
  children,
}: {
  title: string;
  /** Its place in the three steps. */
  step?: number;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={`panel ${className}`} aria-labelledby={id}>
      <header className="panel__head">
        <h2 id={id}>{step && <Step n={step} />}{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

/** Cells in a meter; `--cells` in index.css cuts the bar into the same number. */
const CELLS = 37; // 5 px cells and 2 px gaps in the 258 px panel, so edges stay sharp

export function Meter({ pct, tone, colour, label, valueText }: { pct: number; colour?: string; tone: Tone; label: string; valueText: string }) {
  const v = Math.max(0, Math.min(100, pct));
  // Whole cells only, and at least one for anything above nothing.
  const lit = v > 0 ? Math.max(1, Math.round((v / 100) * CELLS)) : 0;
  return (
    <div
      className="meter"
      role="meter"
      aria-label={label}
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={valueText}
      data-tone={tone}
    >
      <div style={{ transform: `scaleX(${lit / CELLS})`, background: colour }} />
    </div>
  );
}
