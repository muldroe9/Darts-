import { levelOf, rosterAt } from '../../game/bot';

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
      <path d={arc(99, 107, -9, 9)} fill={accent ?? color} stroke="none" />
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

/** Twenty ticks round a ring, the first stretch walked: Rond de klok. */
export function ClockArt({ className }: { className?: string }) {
  const ticks = Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2 - Math.PI / 2;
    const r1 = 26;
    const r2 = i < 7 ? 38 : 33;
    return {
      x1: 40 + Math.cos(a) * r1,
      y1: 40 + Math.sin(a) * r1,
      x2: 40 + Math.cos(a) * r2,
      y2: 40 + Math.sin(a) * r2,
      on: i < 7,
    };
  });
  return (
    <svg className={className} viewBox="0 0 80 80" aria-hidden>
      <g strokeLinecap="round">
        {ticks.map(({ on, ...xy }, i) => (
          <line key={i} {...xy} stroke="currentColor" strokeWidth={on ? 5 : 3} opacity={on ? 1 : 0.5} />
        ))}
      </g>
      <circle cx="40" cy="40" r="7" fill="currentColor" />
    </svg>
  );
}

/** Single, double, triple as rising bars: Shanghai. */
export function TriArt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 80 80" aria-hidden>
      <g fill="currentColor">
        <rect x="8" y="50" width="16" height="22" rx="4" />
        <rect x="32" y="32" width="16" height="40" rx="4" />
        <rect x="56" y="10" width="16" height="62" rx="4" />
      </g>
    </svg>
  );
}

/** Cross hairs: Killer. */
export function AimArt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 80 80" aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
        <circle cx="40" cy="40" r="26" />
        <circle cx="40" cy="40" r="10" />
        <path d="M40 4v16M40 60v16M4 40h16M60 40h16" />
      </g>
    </svg>
  );
}

/**
 * A small face per bot, in the line style of the big bot. The eyes and the head show the level: round eyes to
 * a visor, antennas that grow, a crown on the top step. The mouth and the sides tell the bots on a level
 * apart. Colour comes from the parent.
 */
export function BotFace({ bot, size = 24 }: { bot: number; size?: number }) {
  const l = levelOf(bot);
  const v = Math.max(
    0,
    rosterAt(l).findIndex((p) => p.id === bot),
  );
  const eyes =
    l <= 2 ? (
      <>
        <circle cx="9" cy="13" r="1.6" fill="currentColor" />
        <circle cx="15" cy="13" r="1.6" fill="currentColor" />
      </>
    ) : l <= 4 ? (
      <>
        <rect x="7.6" y="11" width="2.8" height="4" rx="1.4" fill="currentColor" />
        <rect x="13.6" y="11" width="2.8" height="4" rx="1.4" fill="currentColor" />
      </>
    ) : l <= 6 ? (
      <>
        <rect x="7.4" y="11.4" width="3.2" height="3.2" rx="0.6" fill="currentColor" />
        <rect x="13.4" y="11.4" width="3.2" height="3.2" rx="0.6" fill="currentColor" />
      </>
    ) : l <= 8 ? (
      <path d="M7.5 13h3M13.5 13h3" strokeWidth="2.4" />
    ) : (
      <rect x="6.5" y="11.5" width="11" height="3" rx="1.5" fill="currentColor" stroke="none" />
    );
  const mouth = [
    <path d="M10 17h4" />,
    <path d="M9.6 16.4q2.4 2 4.8 0" />,
    <path d="M10 17.4l4-1" />,
    <circle cx="12" cy="17" r="1" />,
    <path d="M10 17.6q2-1.6 4 0" />,
  ][v];
  // Ears, headphones, eyebrows, a cap: one each, the first of a level goes without.
  const extra = [
    null,
    <path d="M2.4 11.5v3.5M21.6 11.5v3.5" />,
    <path d="M7.4 9.4l3 .7M16.6 9.4l-3 .7" strokeWidth="1.4" />,
    <path d="M4.5 9.6h15" strokeWidth="1.4" />,
    <path d="M2.6 12.2a1.6 1.6 0 000 3.2M21.4 12.2a1.6 1.6 0 010 3.2" />,
  ][v];
  const top =
    l === 10 ? (
      <path d="M8 6.2l1.6-3 2.4 2 2.4-2 1.6 3" />
    ) : l >= 7 ? (
      <path d="M9 6.5V4M15 6.5V4" />
    ) : (
      <>
        <path d="M12 6.5V4.5" />
        {l >= 4 && <circle cx="12" cy="3.4" r="1.2" fill="currentColor" stroke="none" />}
      </>
    );
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {top}
      <rect x="4.5" y="6.5" width="15" height="13.5" rx="4.5" />
      {eyes}
      {mouth}
      {extra}
    </svg>
  );
}
