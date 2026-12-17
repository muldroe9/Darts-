import { useState } from 'react';
import { initials } from '../../store/me';
import type { Prefs } from '../../store/storage';
import { Sheet } from '../components/Controls';
import { Person } from '../components/Icons';

export function Profile(props: { prefs: Prefs; matches: number; onName: (name: string) => void; onWipe: () => void }) {
  const [name, setName] = useState(props.prefs.name);
  const [confirm, setConfirm] = useState(false);

  return (
    <main className="screen screen--tabs">
      <header className="page-head">
        <span className="hello__kicker">Jij</span>
        <h1 className="page-head__title x">Profiel</h1>
      </header>

      <div className="profile">
        <div className="profile__card">
          <span className="avatar avatar--lg x" aria-hidden>
            {name.trim() ? initials(name) : <Person size={30} />}
          </span>
          <label className="field" style={{ flex: 1 }}>
            <span className="label">Jouw naam</span>
            <input
              className="text-input"
              value={name}
              maxLength={16}
              placeholder="Bijvoorbeeld Noor"
              autoComplete="given-name"
              enterKeyHint="done"
              onChange={(e) => setName(e.target.value)}
              onBlur={() => props.onName(name.trim())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
            />
          </label>
        </div>
        <p className="hint">
          Met je naam weten we welke speler jij bent. Je gemiddelde op Start en in Statistiek gaat dan over jou, en je staat
          vooraan als je een nieuwe wedstrijd maakt.
        </p>

        <section className="card">
          <div className="card__head">
            <h2 className="card__title">Je gegevens</h2>
          </div>
          <p className="hint" style={{ margin: 0 }}>
            Alles staat alleen op dit toestel: {props.matches} {props.matches === 1 ? 'wedstrijd' : 'wedstrijden'}. Er gaat niets
            naar een server.
          </p>
          <button type="button" className="btn btn--danger press" style={{ alignSelf: 'flex-start', paddingLeft: 0 }} onClick={() => setConfirm(true)}>
            Alle wedstrijden wissen
          </button>
        </section>

        <p className="footnote">OCHE · Jij gooit. Wij tellen.</p>
      </div>

      {confirm && (
        <Sheet title="Alles wissen?" text="Je uitslagen en cijfers verdwijnen van dit toestel. Dat kun je niet terugdraaien." onClose={() => setConfirm(false)}>
          <button type="button" className="btn press" onClick={() => setConfirm(false)}>
            Bewaren
          </button>
          <button
            type="button"
            className="btn btn--danger press"
            onClick={() => {
              setConfirm(false);
              props.onWipe();
            }}
          >
            Wissen
          </button>
        </Sheet>
      )}
    </main>
  );
}
