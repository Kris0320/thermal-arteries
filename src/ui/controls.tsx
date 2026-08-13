// Interface controls. No store access here — panels pass handlers in.
//
// These replace native browser chrome so every control reads as part of one
// instrument. Keyboard semantics established in Pass 1 are preserved; roving
// tabindex and full a11y auditing remain Pass 3.
import type { ReactNode } from 'react';

export function ActionButton({
  children,
  onClick,
  variant = 'default',
  block,
  disabled,
  className,
  ...rest
}: {
  children: ReactNode;
  onClick: () => void;
  variant?: 'default' | 'quiet';
  block?: boolean;
  disabled?: boolean;
  className?: string;
} & { 'aria-label'?: string }) {
  const classes = [
    'btn',
    variant === 'quiet' ? 'btn--quiet' : '',
    block ? 'btn--block' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <button type="button" className={classes} onClick={onClick} disabled={disabled} {...rest}>
      {children}
    </button>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  name: string;
  /** Secondary line — where this option sends heat. */
  detail?: string;
  /** Rendered small and muted, for mappings the source does not state. */
  provenance?: string;
}

/**
 * Mutually-exclusive option list. A selected option and an EXECUTING option
 * are distinguished by two channels at once (accent rule + marker fill), never
 * by colour alone.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  selected,
  executing,
  onSelect,
}: {
  label: string;
  options: SegmentedOption<T>[];
  selected: T;
  /** Whether the selected option is currently being acted on. */
  executing: boolean;
  onSelect: (value: T) => void;
}) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((option) => {
        const isSelected = option.value === selected;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            className="seg__option"
            data-selected={isSelected || undefined}
            data-executing={(isSelected && executing) || undefined}
            onClick={() => onSelect(option.value)}
          >
            <span className="seg__marker" aria-hidden="true" />
            <span className="seg__body">
              <span className="seg__name">{option.name}</span>
              {option.detail && <span className="seg__dest">{option.detail}</span>}
              {option.provenance && <span className="prov-tag">{option.provenance}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onLabel,
  offLabel,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onLabel: string;
  offLabel: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className="toggle"
      onClick={onToggle}
    >
      <span>{label}</span>
      <span className="toggle__state">
        <span className="toggle__indicator" aria-hidden="true" />
        {checked ? onLabel : offLabel}
      </span>
    </button>
  );
}

export function Stepper({
  decreaseLabel,
  increaseLabel,
  onDecrease,
  onIncrease,
  decreaseDisabled,
  increaseDisabled,
  range,
}: {
  decreaseLabel: string;
  increaseLabel: string;
  onDecrease: () => void;
  onIncrease: () => void;
  decreaseDisabled?: boolean;
  increaseDisabled?: boolean;
  /** Contract-derived bounds, shown so a disabled end is never unexplained. */
  range: string;
}) {
  return (
    <div className="stepper">
      <button
        type="button"
        className="btn stepper__btn"
        onClick={onDecrease}
        disabled={decreaseDisabled}
        aria-label={decreaseLabel}
      >
        −
      </button>
      <button
        type="button"
        className="btn stepper__btn"
        onClick={onIncrease}
        disabled={increaseDisabled}
        aria-label={increaseLabel}
      >
        +
      </button>
      <span className="stepper__range">{range}</span>
    </div>
  );
}
