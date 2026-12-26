import { Plus } from './Icons';

/** The people who played before, offered while typing a name. */
export function Names({ names }: { names: string[] }) {
  return (
    <datalist id="known-names">
      {names.map((n) => (
        <option key={n} value={n} />
      ))}
    </datalist>
  );
}

/** The people who played before as buttons: one tap and they are in. */
export function Mates({ names, onPick }: { names: string[]; onPick: (name: string) => void }) {
  if (!names.length) return null;
  return (
    <ul className="mates" aria-label="Eerder gespeeld">
      {names.slice(0, 12).map((n) => (
        <li key={n}>
          <button type="button" className="mates__one press" aria-label={`${n} toevoegen`} onClick={() => onPick(n)}>
            <Plus size={14} /> {n}
          </button>
        </li>
      ))}
    </ul>
  );
}
