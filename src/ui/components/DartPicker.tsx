import { useState } from 'react';
import type { Dart } from '../../game/checkout';
import { Segmented, Sheet } from './Controls';

const NUMBERS = Array.from({ length: 20 }, (_, i) => 20 - i);

/** Pick one dart: enkel, dubbel or triple on a number, the 25, the bull or a miss. */
export function DartPicker(props: {
  /** The dart now on the route: the picker opens on its kind (enkel, dubbel or triple). */
  initial?: Dart;
  title: string;
  text?: string;
  onPick: (d: Dart) => void;
  /** Offered when a dart was picked before: back to the advised route. */
  onReset?: () => void;
  onClose: () => void;
}) {
  const kind = props.initial?.label;
  const [mult, setMult] = useState<1 | 2 | 3>(
    !kind || kind.startsWith('T') ? 3 : kind.startsWith('D') || kind === 'BULL' ? 2 : 1,
  );
  const dart = (n: number): Dart =>
    mult === 3 ? { label: `T${n}`, value: 3 * n } : mult === 2 ? { label: `D${n}`, value: 2 * n } : { label: `${n}`, value: n };
  return (
    <Sheet title={props.title} text={props.text} onClose={props.onClose}>
      <Segmented
        label="Soort"
        value={mult}
        options={[
          { value: 1, label: 'Enkel' },
          { value: 2, label: 'Dubbel' },
          { value: 3, label: 'Triple' },
        ]}
        onChange={setMult}
      />
      <div className="picker">
        {NUMBERS.map((n) => (
          <button key={n} type="button" className="key picker__key press" onClick={() => props.onPick(dart(n))}>
            {dart(n).label}
          </button>
        ))}
        <button type="button" className="key picker__key press" onClick={() => props.onPick({ label: '25', value: 25 })}>
          25
        </button>
        <button type="button" className="key picker__key press" onClick={() => props.onPick({ label: 'BULL', value: 50 })}>
          Bull
        </button>
        <button
          type="button"
          className="key picker__key picker__key--wide press"
          onClick={() => props.onPick({ label: 'Mis', value: 0 })}
        >
          Mis
        </button>
      </div>
      {props.onReset && (
        <button type="button" className="btn press" onClick={props.onReset}>
          Terug naar het advies
        </button>
      )}
    </Sheet>
  );
}
