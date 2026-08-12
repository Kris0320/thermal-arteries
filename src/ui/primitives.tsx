// Shared, dumb UI primitives for the panels. No store access here.
import type { ReactNode } from 'react';

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div
      style={{
        background: 'var(--card)',
        color: 'var(--card-ink)',
        borderRadius: 12,
        padding: 14,
        boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
      }}
    >
      {title && (
        <div className="mono" style={{ fontSize: 11, letterSpacing: '0.12em', color: 'var(--muted)', textTransform: 'uppercase' }}>
          {title}
        </div>
      )}
      {children}
    </div>
  );
}

export function Stat({ value, unit, color = 'var(--card-ink)' }: { value: string | number; unit?: string; color?: string }) {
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
