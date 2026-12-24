/** A drinking cup of a trophy; `size` 1 to 4 makes it wider for the bigger tournaments. */
export function CupArt({ rank = 2, size = 56 }: { rank?: 1 | 2 | 3 | 4; size?: number }) {
  const w = 11 + 2 * rank;
  const l = 32 - w;
  const r = 32 + w;
  return (
    <svg
      className="cupart"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden
    >
      <path
        d={`M${l} 10H${r}L${r - 3} 26C${r - 5} 36 38 40 32 40S${l + 5} 36 ${l + 3} 26Z`}
        fill="currentColor"
        fillOpacity=".14"
      />
      <path
        d={`M${l + 1} 15H${l - 8}C${l - 8} 25 ${l - 3} 30 ${l + 4} 30M${r - 1} 15H${r + 8}C${r + 8} 25 ${r + 3} 30 ${r - 4} 30`}
      />
      <path d={`M32 40V49M${24 - rank} 55H${40 + rank}M26 49H38`} />
    </svg>
  );
}

/** Two cups share a size, eight in four steps; the one with friends is in the middle. */
export const rankOf = (cup: number | null): 1 | 2 | 3 | 4 => (cup === null ? 2 : ((Math.floor(cup / 2) + 1) as 1 | 2 | 3 | 4));
