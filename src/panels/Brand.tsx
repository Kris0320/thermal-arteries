import { useCopy } from '../i18n';

export function Brand() {
  const t = useCopy();
  return (
    <div className="brand">
      {/* The mark without its tile, which would not show on this background. */}
      <svg viewBox="10 11 44 42" fill="none" strokeWidth="8" aria-hidden="true">
        <path stroke="#F2F8FE" d="M14 53a18 18 0 0 1 36 0" />
        <path stroke="#FF7F3F" d="M10 15H18A14 14 0 0 1 32 29V53M54 15H46A14 14 0 0 0 32 29V53" />
      </svg>
      <div>
        <h1>Thermal Arteries</h1>
        <p className="brand__long">{t.tagline}</p>
        <p className="brand__short">{t.taglineShort}</p>
      </div>
    </div>
  );
}
