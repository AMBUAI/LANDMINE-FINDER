/** Lightweight inline SVG glyphs - no image assets, no icon fonts. */

export function MineGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M12 2.2v3.6M12 18.2v3.6M2.2 12h3.6M18.2 12h3.6" />
        <path d="M5.1 5.1l2.6 2.6M16.3 16.3l2.6 2.6M18.9 5.1l-2.6 2.6M7.7 16.3l-2.6 2.6" />
      </g>
      <circle cx="12" cy="12" r="6.4" fill="currentColor" />
      <circle cx="9.7" cy="9.7" r="1.9" fill="rgba(255,255,255,.55)" />
    </svg>
  );
}

export function FlagGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M7 22V3"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M7.2 4.2h10.6l-3.1 4.1 3.1 4.2H7.2z" fill="currentColor" />
    </svg>
  );
}

export function SoldierGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path
        d="M16 3.2c-3.6 0-6 2.6-6 6v2.1c0 1 .3 1.9.8 2.7-2.6 1.4-4.3 4-4.3 7.1v6.6h19v-6.6c0-3.1-1.7-5.7-4.3-7.1.5-.8.8-1.7.8-2.7V9.2c0-3.4-2.4-6-6-6z"
        fill="currentColor"
      />
      <path
        d="M9.4 8.4h13.2c0-3.6-2.9-6.4-6.6-6.4S9.4 4.8 9.4 8.4z"
        fill="currentColor"
        opacity="0.75"
      />
      <rect x="9.6" y="9.4" width="12.8" height="3" rx="1.5" fill="rgba(0,0,0,.42)" />
    </svg>
  );
}
