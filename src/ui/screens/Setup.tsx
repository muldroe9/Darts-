import { useState } from 'react';
import type { CricketConfig } from '../../game/cricket';
import type { X01Config } from '../../game/x01';
import type { Mode, Prefs } from '../../store/storage';
import { Segmented, Stepper } from '../components/Controls';
import { Arrow, Back, Close, Plus, Shuffle } from '../components/Icons';

const MAX_PLAYERS = 6;

export function Setup(props: {
  mode: Mode;
  prefs: Prefs;
  onBack: () => void;
  onStart: (mode: Mode, players: string[], config: X01Config | CricketConfig) => void;
}) {
  const { mode } = props;
  const [players, setPlayers] = useState<string[]>(props.prefs.players);
  const [x01, setX01] = useState<X01Config>(props.prefs.x01);
  const [cricket, setCricket] = useState<CricketConfig>(props.prefs.cricket);
  const [useSets, setUseSets] = useState(props.prefs.x01.setsToWin > 1);

  const names = players.map((p, i) => p.trim() || `Speler ${i + 1}`);

  const setName = (i: number, v: string) => setPlayers((ps) => ps.map((p, j) => (j === i ? v : p)));
  const add = () => setPlayers((ps) => [...ps, ''].slice(0, MAX_PLAYERS));
  const remove = (i: number) => setPlayers((ps) => ps.filter((_, j) => j !== i));
  const rotate = () => setPlayers((ps) => [...ps.slice(1), ps[0]]);

  const start = () => {
    if (mode === 'x01') props.onStart(mode, names, { ...x01, setsToWin: useSets ? Math.max(2, x01.setsToWin) : 1 });
    else props.onStart(mode, names, cricket);
  };

  return (
    <main className="screen">
      <header className="topbar">
        <button type="button" className="round-btn press" aria-label="Terug" onClick={props.onBack}>
          <Back />
        </button>
        <span className="topbar__title x">Nieuwe wedstrijd</span>
        <span />
      </header>

      <div className="setup">
        <h1 className="setup__title x">{mode === 'x01' ? 'X01' : 'Cricket'}</h1>

        <div className="field">
          <span className="label" id="players-label">
            Spelers
          </span>
          <div className="players" role="list" aria-labelledby="players-label">
            {players.map((p, i) => (
              <div className="player" role="listitem" key={i}>
                <span className={`player__badge${i === 0 ? ' player__badge--first' : ''}`} aria-hidden>
                  {i + 1}
                </span>
                <input
                  className="player__input"
                  value={p}
                  placeholder={`Speler ${i + 1}`}
                  aria-label={`Naam speler ${i + 1}`}
                  maxLength={16}
                  autoComplete="off"
                  enterKeyHint="done"
                  onChange={(e) => setName(i, e.target.value)}
                  onFocus={(e) => e.target.select()}
                />
                {players.length > 1 && (
                  <button type="button" className="icon-btn press" aria-label={`${names[i]} verwijderen`} onClick={() => remove(i)}>
                    <Close size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="player-actions">
            <button type="button" className="btn btn--staal press" disabled={players.length >= MAX_PLAYERS} onClick={add}>
              <Plus size={16} /> Speler
            </button>
            <button type="button" className="btn btn--staal press" disabled={players.length < 2} onClick={rotate}>
              <Shuffle size={16} /> Wie begint
            </button>
          </div>
          <p className="hint">{names[0]} gooit de eerste leg. Daarna begint steeds de volgende.</p>
        </div>

        {mode === 'x01' ? (
          <>
            <div className="field">
              <span className="label">Startscore</span>
              <Segmented
                label="Startscore"
                display
                value={x01.start}
                options={[301, 501, 701, 1001].map((n) => ({ value: n, label: String(n) }))}
                onChange={(start) => setX01({ ...x01, start })}
              />
            </div>
            <div className="field">
              <span className="label">Uitgooien</span>
              <Segmented
                label="Uitgooien"
                value={x01.outRule}
                options={[
                  { value: 'double', label: 'Dubbel' },
                  { value: 'master', label: 'Master' },
                  { value: 'single', label: 'Enkel' },
                ]}
                onChange={(outRule) => setX01({ ...x01, outRule })}
              />
            </div>
            <div className="field">
              <span className="label">Ingooien</span>
              <Segmented
                label="Ingooien"
                value={x01.inRule}
                options={[
                  { value: 'straight', label: 'Direct' },
                  { value: 'double', label: 'Dubbel in' },
                ]}
                onChange={(inRule) => setX01({ ...x01, inRule })}
              />
            </div>
            <div className="field">
              <span className="label">Wedstrijd</span>
              <Segmented
                label="Wedstrijdvorm"
                value={useSets ? 'sets' : 'legs'}
                options={[
                  { value: 'legs', label: 'Legs' },
                  { value: 'sets', label: 'Sets' },
                ]}
                onChange={(v) => setUseSets(v === 'sets')}
              />
              {useSets && (
                <Stepper
                  title="Sets"
                  sub={`Wie er eerst ${Math.max(2, x01.setsToWin)} wint`}
                  value={Math.max(2, x01.setsToWin)}
                  min={2}
                  max={7}
                  onChange={(setsToWin) => setX01({ ...x01, setsToWin })}
                />
              )}
              <Stepper
                title={useSets ? 'Legs per set' : 'Legs'}
                sub={`Wie er eerst ${x01.legsToWin} wint`}
                value={x01.legsToWin}
                min={1}
                max={11}
                onChange={(legsToWin) => setX01({ ...x01, legsToWin })}
              />
            </div>
          </>
        ) : (
          <>
            <div className="field">
              <span className="label">Variant</span>
              <Segmented
                label="Variant"
                value={cricket.variant}
                options={[
                  { value: 'standard', label: 'Standaard' },
                  { value: 'cutthroat', label: 'Cut-throat' },
                ]}
                onChange={(variant) => setCricket({ ...cricket, variant })}
              />
              <p className="hint">
                {cricket.variant === 'standard'
                  ? 'Sluit 15 tot 20 en de bull. Punten op een open nummer tellen voor jou. Alles dicht en de meeste punten wint.'
                  : 'Punten op een nummer dat de ander nog open heeft, gaan naar die ander. Alles dicht en de minste punten wint.'}
              </p>
            </div>
            <div className="field">
              <span className="label">Wedstrijd</span>
              <Stepper
                title="Legs"
                sub={`Wie er eerst ${cricket.legsToWin} wint`}
                value={cricket.legsToWin}
                min={1}
                max={11}
                onChange={(legsToWin) => setCricket({ ...cricket, legsToWin })}
              />
            </div>
          </>
        )}
      </div>

      <div className="dock">
        <button type="button" className="cta press" onClick={start}>
          Start
          <span className="cta__arrow">
            <Arrow />
          </span>
        </button>
      </div>
    </main>
  );
}
