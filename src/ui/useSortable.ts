import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

interface Drag {
  from: number;
  /** Where the row would land now. */
  to: number;
  dy: number;
  /** Height of the row being dragged: the others make this much room. */
  height: number;
}

/**
 * Dragging the rows of a short list into another order by their handle. The list itself changes on release,
 * so nothing jumps under the finger; until then the other rows only move aside. The arrow keys do the same
 * from the keyboard.
 */
export function useSortable(count: number, move: (from: number, to: number) => void) {
  const rows = useRef<(HTMLElement | null)[]>([]);
  const start = useRef<{ pointer: number; y: number; mids: number[] } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  const row = (i: number) => {
    let shift = 0;
    if (drag && i === drag.from) shift = drag.dy;
    else if (drag && i > drag.from && i <= drag.to) shift = -drag.height;
    else if (drag && i < drag.from && i >= drag.to) shift = drag.height;
    return {
      ref: (el: HTMLElement | null) => {
        rows.current[i] = el;
      },
      style: shift ? { transform: `translateY(${shift}px)` } : undefined,
      'data-drag': drag ? (i === drag.from ? 'on' : 'aside') : undefined,
    };
  };

  const end = (e: PointerEvent, keep: boolean) => {
    if (!start.current || e.pointerId !== start.current.pointer) return;
    start.current = null;
    if (keep && drag && drag.to !== drag.from) move(drag.from, drag.to);
    setDrag(null);
  };

  const handle = (i: number) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (start.current || e.button !== 0) return;
      const boxes = rows.current.slice(0, count).map((el) => el!.getBoundingClientRect());
      start.current = { pointer: e.pointerId, y: e.clientY, mids: boxes.map((b) => b.top + b.height / 2) };
      e.currentTarget.setPointerCapture(e.pointerId);
      setDrag({ from: i, to: i, dy: 0, height: boxes[i].height });
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const s = start.current;
      if (!s || e.pointerId !== s.pointer) return;
      // The row stays within the list.
      const dy = Math.min(s.mids[count - 1] - s.mids[i], Math.max(s.mids[0] - s.mids[i], e.clientY - s.y));
      // Half a row further than a neighbour's edge is enough to change places.
      const mid = s.mids[i] + dy;
      let to = i;
      while (to < count - 1 && mid > (s.mids[to] + s.mids[to + 1]) / 2) to++;
      while (to > 0 && mid < (s.mids[to] + s.mids[to - 1]) / 2) to--;
      setDrag((d) => d && { ...d, dy, to });
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => end(e, true),
    onPointerCancel: (e: PointerEvent<HTMLElement>) => end(e, false),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1;
      if (to < 0 || to >= count) return;
      e.preventDefault();
      move(i, to);
      // The focus goes along with the row.
      const from = e.currentTarget;
      requestAnimationFrame(() => {
        if (document.activeElement !== from) from.focus();
      });
    },
  });

  /** The place a row has now, during the drag too. */
  const placeOf = (i: number) => {
    if (!drag) return i;
    if (i === drag.from) return drag.to;
    if (i > drag.from && i <= drag.to) return i - 1;
    if (i < drag.from && i >= drag.to) return i + 1;
    return i;
  };

  return { row, handle, placeOf };
}
