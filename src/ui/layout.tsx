// ── Structural layout primitives (Dashboard Pass 1) ───────────────────────
// Structure only: these components carry no colour decisions and no design
// tokens. The visual system (Panel/ValueReadout/Meter/tokens) lands in Pass 2.
// No store access here — same rule as ui/primitives.tsx.
import type { ReactNode } from 'react';

/** Off-screen text that stays in the accessibility tree. */
export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="visually-hidden">{children}</span>;
}

/**
 * One module inside a continuous rail surface. Modules do not float: the rail
 * is the surface, and siblings are separated by a hairline rule (see
 * `.rail > * + *` in index.css).
 *
 * `id` also drives the mobile ordering hooks (`.module--<id>`), so it must be
 * stable and unique.
 */
export function Module({
  id,
  label,
  meta,
  children,
}: {
  id: string;
  label: string;
  meta?: ReactNode;
  children: ReactNode;
}) {
  const headingId = `module-${id}-label`;
  return (
    <section className={`module module--${id}`} data-module={id} aria-labelledby={headingId}>
      <div className="module__head">
        <h2 className="mono module__label" id={headingId}>
          {label}
        </h2>
        {meta !== undefined && meta !== null && <div className="mono module__meta">{meta}</div>}
      </div>
      <div className="module__body">{children}</div>
    </section>
  );
}

/**
 * The scene container — THREE DOM ROWS, not overlays.
 *
 *   header  (~40–44px)  DOM, outside the canvas box
 *   canvas  (1fr)       WebGL only; no dashboard DOM inside it
 *   legend  (~32–40px)  DOM, outside the canvas box
 *
 * Nothing is absolutely positioned over the canvas, so the scene needs only
 * ~12–16px of internal safety padding rather than reserved overlay bands.
 * The row heights are constant per tier, so toggling ATO (which changes the
 * header's contents) never resizes the WebGL box.
 */
export function ScenePlate({
  header,
  legend,
  children,
}: {
  header: ReactNode;
  legend: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="plate">
      <div className="plate__header">{header}</div>
      <div className="plate__canvas">{children}</div>
      <div className="plate__legend">{legend}</div>
    </div>
  );
}

/**
 * A disclosure row that expands its detail IN PLACE — used by Network Assets
 * so selected-asset detail needs no separate panel. Expansion is driven by
 * `selectedAssetId`, so the store stays the single source of selection truth.
 */
export function ExpandableRow({
  id,
  label,
  value,
  expanded,
  onToggle,
  children,
}: {
  id: string;
  label: string;
  value: ReactNode;
  expanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const detailId = `asset-${id}-detail`;
  return (
    <li className="arow" data-expanded={expanded || undefined}>
      <button
        type="button"
        className="arow__control"
        aria-expanded={expanded}
        aria-controls={detailId}
        onClick={onToggle}
      >
        <span className="arow__label">{label}</span>
        <span className="mono arow__value">{value}</span>
      </button>
      <div className="arow__detail" id={detailId} hidden={!expanded}>
        {children}
      </div>
    </li>
  );
}

/** Definition rows used inside expanded asset detail and small readouts. */
export function KeyValues({ items }: { items: { key: string; value: string }[] }) {
  return (
    <dl className="kv">
      {items.map((item) => (
        <div className="kv__row" key={item.key}>
          <dt className="mono kv__key">{item.key}</dt>
          <dd className="mono kv__value">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
