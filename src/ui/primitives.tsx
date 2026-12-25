// ── Shared presentation pieces. No store access. ──────────────────────────
import { useId, type ReactNode } from 'react';

export type Tone = 'heat' | 'good' | 'alert' | 'plain';

export function Panel({
  title,
  aside,
  className = '',
  children,
}: {
  title: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={`panel ${className}`} aria-labelledby={id}>
      <header className="panel__head">
        <h2 id={id}>{title}</h2>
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
