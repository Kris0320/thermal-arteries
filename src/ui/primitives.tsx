// Display primitives for the panels. No store access here.
//
// Tone is a closed enum, not a free-form colour string: semantic hue is
// reserved for state, so a panel cannot invent one. `temp` and `comfort` are
// MEASURE hues (what a metric is); `warn` and `critical` are WARNING hues
// (something is wrong).
import type { ReactNode } from 'react';

export type Tone = 'neutral' | 'temp' | 'comfort' | 'warn' | 'critical';

const toneAttr = (tone: Tone) => (tone === 'neutral' ? undefined : tone);

export function ValueReadout({
  value,
  unit,
  tone = 'neutral',
  size = 'standard',
}: {
  value: string | number;
  unit?: string;
  tone?: Tone;
  size?: 'hero' | 'standard' | 'compact';
}) {
  return (
    <div className={`value value--${size}`}>
      <span className="value__num" data-tone={toneAttr(tone)}>
        {value}
      </span>
      {unit && <span className="value__unit">{unit}</span>}
    </div>
  );
}

export function Meter({
  pct,
  tone = 'neutral',
  emphasis,
  label,
  valueText,
}: {
  pct: number;
  tone?: Tone;
  /** Tints the TRACK, so an empty meter can still carry a warning. */
  emphasis?: 'warn';
  label: string;
  valueText?: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div
      className="meter"
      data-emphasis={emphasis}
      role="meter"
      aria-label={label}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={valueText}
    >
      <div className="meter__fill" data-tone={toneAttr(tone)} style={{ width: `${clamped}%` }} />
    </div>
  );
}

export function StatusChip({ children, tone = 'neutral' }: { children: ReactNode; tone?: Tone }) {
  return (
    <span className="chip" data-tone={toneAttr(tone)}>
      {children}
    </span>
  );
}

/** Small, restrained marker for values the source does not directly support. */
export function ProvenanceTag({ children, block }: { children: ReactNode; block?: boolean }) {
  return <span className={`prov-tag${block ? ' prov-tag--block' : ''}`}>{children}</span>;
}

export function NoteBlock({ children, meta }: { children: ReactNode; meta?: boolean }) {
  return <p className={meta ? 'note note--meta' : 'note'}>{children}</p>;
}

/** Key/value rows used in expanded asset detail and small readouts. */
export function DataRows({ items }: { items: { key: string; value: string }[] }) {
  return (
    <dl className="kv">
      {items.map((item) => (
        <div className="kv__row" key={item.key}>
          <dt className="kv__key">{item.key}</dt>
          <dd className="kv__value">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
