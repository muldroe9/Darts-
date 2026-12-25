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
