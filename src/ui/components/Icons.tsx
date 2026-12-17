type P = { size?: number };

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
});

export const Close = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const Back = ({ size = 20 }: P) => (
  <svg {...base(size)}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

export const Undo = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);

export const Arrow = ({ size = 20 }: P) => (
  <svg {...base(size)} strokeWidth={2.4}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const Plus = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const Minus = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <path d="M5 12h14" />
  </svg>
);

export const Shuffle = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
  </svg>
);

export const Bot = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <rect x="4" y="7" width="16" height="12" rx="4" />
    <path d="M12 3v4M9 12.5v1M15 12.5v1" />
  </svg>
);

/** The OCHE mark: a bull above the oche line. */
export const Logo = ({ size = 28 }: P) => (
  <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden>
    <circle cx="14" cy="11" r="6.5" fill="none" stroke="#CCFF33" strokeWidth="3" />
    <rect x="6" y="21" width="16" height="3" rx="1.5" fill="#F4F4F2" />
  </svg>
);

/** Cricket marks: one stroke, a cross, or a closed circle. */
export function Marks({ n }: { n: number }) {
  if (n <= 0) return <span aria-hidden style={{ width: 24, height: 24 }} />;
  const label = n >= 3 ? 'gesloten' : `${n} raak`;
  if (n >= 3)
    return (
      <svg role="img" aria-label={label} width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
        <circle cx="13" cy="13" r="11" />
        <path d="M17.5 7L8.5 19M8.5 7l9 12" />
      </svg>
    );
  return (
    <svg role="img" aria-label={label} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
      <path d="M17 5L7 19" />
      {n === 2 && <path d="M7 5l10 14" />}
    </svg>
  );
}
