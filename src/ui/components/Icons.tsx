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

export const Microphone = ({ size = 20 }: P) => (
  <svg {...base(size)}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
  </svg>
);

export const Back = ({ size = 20 }: P) => (
  <svg {...base(size)}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

export const Chevron = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <path d="M6 9l6 6 6-6" />
  </svg>
);

export const Undo = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);

export const List = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <path d="M4 6h.01M4 12h.01M4 18h.01" strokeWidth={3} />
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

export const Chart = ({ size = 22 }: P) => (
  <svg {...base(size)}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <path d="M7 15l3.5-4 3 2.5L17 9" />
  </svg>
);

export const Person = ({ size = 22 }: P) => (
  <svg {...base(size)}>
    <circle cx="12" cy="8.5" r="3.8" />
    <path d="M4.5 20c1.3-3.6 4.2-5.5 7.5-5.5s6.2 1.9 7.5 5.5" />
  </svg>
);

export const Target = ({ size = 22 }: P) => (
  <svg {...base(size)}>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="12" cy="12" r="0.6" fill="currentColor" />
  </svg>
);

export const Play = ({ size = 18 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z" fill="currentColor" />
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
      <svg
        role="img"
        aria-label={label}
        width="26"
        height="26"
        viewBox="0 0 26 26"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      >
        <circle cx="13" cy="13" r="11" />
        <path d="M17.5 7L8.5 19M8.5 7l9 12" />
      </svg>
    );
  return (
    <svg
      role="img"
      aria-label={label}
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
    >
      <path d="M17 5L7 19" />
      {n === 2 && <path d="M7 5l10 14" />}
    </svg>
  );
}

export const Save = ({ size = 22 }: P) => (
  <svg {...base(size)}>
    <path d="M12 4v11M7 10l5 5 5-5" />
    <path d="M5 19h14" />
  </svg>
);

export const Share = ({ size = 22 }: P) => (
  <svg {...base(size)}>
    <path d="M12 3v12M8 7l4-4 4 4" />
    <path d="M6 11H5v9h14v-9h-1" />
  </svg>
);

/** Six dots: something to drag by. */
export const Grip = ({ size = 18 }: P) => (
  <svg {...base(size)} fill="currentColor" stroke="none">
    <circle cx="9" cy="5" r="1.8" />
    <circle cx="15" cy="5" r="1.8" />
    <circle cx="9" cy="12" r="1.8" />
    <circle cx="15" cy="12" r="1.8" />
    <circle cx="9" cy="19" r="1.8" />
    <circle cx="15" cy="19" r="1.8" />
  </svg>
);

/** A dart's way into a double: the highest finish. */
export const FinishIcon = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <circle cx="11" cy="13" r="8" />
    <circle cx="11" cy="13" r="3" />
    <path d="M11 13l9.5-9.5M17 3.5V7h3.5" />
  </svg>
);

/** The quickest leg. */
export const BoltIcon = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z" />
  </svg>
);

/** The best match. */
export const CrownIcon = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <path d="M4 18.5h16M4.5 14.5L3 6.5l5 3.5 4-6 4 6 5-3.5-1.5 8z" />
  </svg>
);
