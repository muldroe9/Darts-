/**
 * Card illustrations, drawn from the board itself: rings, wires and marks.
 * Decorative only, so hidden from screen readers.
 */

const SEGMENTS = Array.from({ length: 20 }, (_, i) => (i * 18 + 9) * (Math.PI / 180));

/** A dartboard in wireframe, cropped by its card. */
export function BoardArt({ color, accent, className }: { color: string; accent?: string; className?: string }) {
  const rings = [170, 162, 107, 99, 50, 16];
  return (
    <svg className={className} viewBox="-180 -180 360 360" aria-hidden>
      <g fill="none" stroke={color} strokeWidth="2.2">
        {rings.map((r) => (
          <circle key={r} r={r} />
        ))}
        {SEGMENTS.map((a, i) => (
          <line key={i} x1={Math.sin(a) * 16} y1={-Math.cos(a) * 16} x2={Math.sin(a) * 170} y2={-Math.cos(a) * 170} />
        ))}
      </g>
      {/* The treble 20 bed, lit. */}
      <path
        d={arc(99, 107, -9, 9)}
        fill={accent ?? color}
        stroke="none"
      />
      <circle r="6.35" fill={accent ?? color} />
    </svg>
  );
}

function arc(r1: number, r2: number, a1: number, a2: number) {
  const p = (r: number, a: number) => {
    const t = (a * Math.PI) / 180;
    return `${(Math.sin(t) * r).toFixed(2)} ${(-Math.cos(t) * r).toFixed(2)}`;
  };
  return `M ${p(r2, a1)} A ${r2} ${r2} 0 0 1 ${p(r2, a2)} L ${p(r1, a2)} A ${r1} ${r1} 0 0 0 ${p(r1, a1)} Z`;
}

/** The bot: a head on an aim line. */
export function BotArt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 160 160" aria-hidden>
      <defs>
        <radialGradient id="botglow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#CCFF33" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#CCFF33" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="80" cy="84" r="78" fill="url(#botglow)" />
      <g fill="none" stroke="#CCFF33" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M80 26v18" />
        <circle cx="80" cy="22" r="5" fill="#CCFF33" stroke="none" />
        <rect x="34" y="44" width="92" height="74" rx="24" />
      </g>
      <rect x="58" y="70" width="12" height="18" rx="6" fill="#CCFF33" />
      <rect x="90" y="70" width="12" height="18" rx="6" fill="#CCFF33" />
      <path d="M66 102h28" stroke="#CCFF33" strokeWidth="5" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}

/** Cricket marks, large: one, two, closed. */
export function MarksArt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 220 80" aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round">
        <path d="M40 14L18 66" />
        <path d="M110 14L88 66M88 14l22 52" />
        <circle cx="180" cy="40" r="28" />
        <path d="M191 22l-22 36M169 22l22 36" />
      </g>
    </svg>
  );
}

/** A checkout in outline type. */
export function ScoreArt({ text, className }: { text: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 240 90" aria-hidden>
      <text
        x="240"
        y="78"
        textAnchor="end"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        style={{ font: '900 96px var(--display)', fontStretch: '125%', letterSpacing: '-0.04em' }}
      >
        {text}
      </text>
    </svg>
  );
}
