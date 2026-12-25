// ── Shared presentation pieces. No store access. ──────────────────────────
import type { ReactNode } from 'react';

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
  const id = `p-${title.toLowerCase().replace(/\W+/g, '-')}`;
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

export function Meter({ pct, tone, colour, label, valueText }: { pct: number; colour?: string; tone: Tone; label: string; valueText: string }) {
  const v = Math.max(0, Math.min(100, pct));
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
      <div style={{ transform: `scaleX(${v / 100})`, background: colour }} />
    </div>
  );
}
