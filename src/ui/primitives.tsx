// Shared, dumb UI primitives for the panels. No store access here.
//
// Pass 1 keeps these as-is apart from the removal of `Card`: modules no longer
// float as individual cards, they sit inside a continuous rail surface (see
// `Module` in ui/layout.tsx). `Stat` and `Bar` become `ValueReadout` and
// `Meter` — with tabular numerals, threshold ticks and ARIA — in Pass 2.

export function Stat({
  value,
  unit,
  color = 'var(--card-ink)',
}: {
  value: string | number;
  unit?: string;
  color?: string;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginTop: 4 }}>
      <span style={{ fontSize: 34, fontWeight: 700, color, lineHeight: 1 }}>{value}</span>
      {unit && <span style={{ fontSize: 15, color: 'var(--muted)' }}>{unit}</span>}
    </div>
  );
}

export function Bar({ pct, color = 'var(--good)' }: { pct: number; color?: string }) {
  return (
    <div style={{ height: 6, borderRadius: 999, background: 'rgba(0,0,0,0.08)', marginTop: 10, overflow: 'hidden' }}>
      <div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', background: color, transition: 'width 0.4s ease' }} />
    </div>
  );
}
