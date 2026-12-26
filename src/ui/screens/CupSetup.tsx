import { useMemo, useState } from 'react';
import { BOT_LEVELS, MAX_LEVEL, MIN_LEVEL } from '../../game/bot';
import { CUPS, cupFor, type FriendsSetup } from '../../game/cup';
import { knownNames, lastMates, myX01, x01Totals } from '../../store/me';
import type { Match, Prefs } from '../../store/storage';
import { Segmented, Stepper } from '../components/Controls';
import { Mates, Names } from '../components/Names';
import { CupPhoto, Hero, rankOf } from '../components/Photo';
import { Arrow, Back, Close, Plus } from '../components/Icons';

const MAX = 8;
const generic = (n: string) => /^Speler \d+$/.test(n.trim());

/** Start a tournament: pick a cup to play for alone, or put friends in one. */
export function CupSetup(props: {
  prefs: Prefs;
  history: Match[];
  onBack: () => void;
  onSolo: (cup: number) => void;
  onFriends: (f: FriendsSetup) => void;
}) {
  const { prefs, history } = props;
  const me = prefs.name.trim();
  const average = useMemo(() => x01Totals(myX01(history, prefs.name).slice(0, 10)).average, [history, prefs.name]);
  const [kind, setKind] = useState<'solo' | 'friends'>('solo');
  const [cup, setCup] = useState(() => cupFor(average));
  const known = useMemo(() => knownNames(history), [history]);
  const won = (i: number) => prefs.trophies.filter((t) => t.cup === i).length;

  const [names, setNames] = useState<string[]>(() => {
    const last = prefs.friends?.players ?? lastMates(prefs.mates, history);
    const list = last.map((n) => (generic(n) ? '' : n));
    if (me && !list.some((n) => n.toLowerCase() === me.toLowerCase())) {
      // The owner takes the first empty place, else one in front.
      const free = list.indexOf('');
      if (free >= 0) list[free] = me;
      else list.unshift(me);
    }
    while (list.length < 2) list.push('');
    return list.slice(0, MAX);
  });
  const [size, setSize] = useState<4 | 8>(prefs.friends?.size ?? 4);
  const [start, setStart] = useState<FriendsSetup['start']>(prefs.friends?.start ?? 501);
  const [legs, setLegs] = useState(prefs.friends?.legs ?? 2);
  const [level, setLevel] = useState(prefs.friends?.level ?? 3);

  const others = known.filter((n) => !names.some((x) => x.trim().toLowerCase() === n.toLowerCase()));
  const field = names.length > 4 ? 8 : size;
  const bots = field - names.length;
  const players = names.map((n, i) => n.trim() || `Speler ${i + 1}`);
  // The bracket and the record go by name: two of the same cannot be told apart.
  const twice = players.find((n, i) => players.findIndex((x) => x.toLowerCase() === n.toLowerCase()) !== i);

  const honours = new Map<string, number>();
  for (const t of prefs.trophies) if (t.cup === null) honours.set(t.name, (honours.get(t.name) ?? 0) + 1);

  return (
    <main className="screen">
      <header className="topbar">
        <button type="button" className="round-btn press" aria-label="Terug" onClick={props.onBack}>
          <Back />
        </button>
      </header>

      <Hero of="cup" title="Toernooi" />

      <div className="setup">
        <Segmented
          label="Met wie"
          value={kind}
          options={[
            { value: 'solo', label: 'Alleen' },
            { value: 'friends', label: 'Vrienden' },
          ]}
          onChange={setKind}
          display
          large
        />

        {kind === 'solo' ? (
          <div className="cups" role="radiogroup" aria-label="Beker">
            {CUPS.map((c, i) => (
              <button
                key={c.name}
                type="button"
                role="radio"
                aria-checked={cup === i}
                className={`cups__row press${won(i) ? ' cups__row--won' : ''}`}
                onClick={() => setCup(i)}
              >
                <CupPhoto rank={rankOf(i)} />
                <span className="cups__text">
                  <span className="cups__head">
                    <span className="cups__name x">{c.name}</span>
                    {won(i) > 0 && <span className="cups__won num">{won(i)}× gewonnen</span>}
                  </span>
                  <span className="cups__steps num">
                    {(['Kwart', 'Halve', 'Finale'] as const).map((r, k) => (
                      <span key={r}>
                        <span className="cups__round">{r}</span>
                        {BOT_LEVELS[c.levels[k] - 1].average}
                      </span>
                    ))}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <section className="section">
              <h2 className="section__title x" id="cup-players">
                Spelers
              </h2>
              <div className="players" role="list" aria-labelledby="cup-players">
                {names.map((n, i) => (
                  <div className="player" role="listitem" key={i}>
                    <span className="player__badge" aria-hidden>
                      {i + 1}
                    </span>
                    <input
                      className="player__input"
                      value={n}
                      placeholder={`Speler ${i + 1}`}
                      aria-label={`Naam speler ${i + 1}`}
                      maxLength={16}
                      autoComplete="off"
                      list="known-names"
                      enterKeyHint="done"
                      onChange={(e) => setNames((l) => l.map((x, j) => (j === i ? e.target.value : x)))}
                      onFocus={(e) => e.target.select()}
                    />
                    {names.length > 2 && (
                      <button
                        type="button"
                        className="icon-btn press"
                        aria-label={`${players[i]} verwijderen`}
                        onClick={() => setNames((l) => l.filter((_, j) => j !== i))}
                      >
                        <Close size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <Names names={others} />
              {(names.length < MAX || names.some((n) => !n.trim())) && (
                <Mates
                  names={others}
                  onPick={(name) =>
                    setNames((l) => {
                      const free = l.findIndex((n) => !n.trim());
                      return free >= 0 ? l.map((n, i) => (i === free ? name : n)) : [...l, name].slice(0, MAX);
                    })
                  }
                />
              )}
              <div className="player-actions player-actions--one">
                <button
                  type="button"
                  className="btn btn--staal press"
                  disabled={names.length >= MAX}
                  onClick={() => setNames((l) => [...l, ''])}
                >
                  <Plus size={16} /> Speler
                </button>
              </div>
              {twice && (
                <p className="hint" role="alert">
                  {twice} staat er twee keer in. Geef iedereen een eigen naam.
                </p>
              )}
            </section>

            <section className="section">
              <h2 className="section__title x">Instellingen</h2>
              <div className="card">
                <div className="setting">
                  <span className="setting__title">Schema</span>
                  <Segmented
                    label="Schema"
                    value={field}
                    options={[
                      { value: 4, label: 'Met 4', disabled: names.length > 4 },
                      { value: 8, label: 'Met 8' },
                    ]}
                    onChange={(v) => setSize(v as 4 | 8)}
                  />
                  {bots > 0 && (
                    <Stepper
                      title={bots === 1 ? '1 bot' : `${bots} bots`}
                      sub="3-darts gem."
                      value={BOT_LEVELS[level - 1].average}
                      min={BOT_LEVELS[MIN_LEVEL - 1].average}
                      max={BOT_LEVELS[MAX_LEVEL - 1].average}
                      onChange={(v) => setLevel(v > BOT_LEVELS[level - 1].average ? level + 1 : level - 1)}
                    />
                  )}
                </div>

                <div className="setting">
                  <span className="setting__title">Wedstrijd</span>
                  <Segmented
                    label="Startscore"
                    value={start}
                    options={[
                      { value: 301, label: '301' },
                      { value: 501, label: '501' },
                    ]}
                    onChange={setStart}
                    display
                  />
                  <Stepper title="Legs" sub={`Finale tot ${legs + 1}`} value={legs} min={1} max={5} onChange={setLegs} />
                </div>
              </div>
            </section>

            {honours.size > 0 && (
              <div className="section">
                <h2 className="section__title x">Vriendenbeker gewonnen</h2>
                <ul className="fchips">
                  {[...honours]
                    .sort((a, b) => b[1] - a[1])
                    .map(([n, k]) => (
                      <li key={n} className="fchip">
                        {n}
                        <span className="fchip__n num">{k}×</span>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>

      <div className="dock">
        <button
          type="button"
          className="cta press"
          disabled={kind === 'friends' && !!twice}
          onClick={() => (kind === 'solo' ? props.onSolo(cup) : props.onFriends({ players, size: field, start, legs, level }))}
        >
          {/* The cup picked beforehand can be further down than the screen shows. */}
          {kind === 'solo' ? `Loten voor de ${CUPS[cup].name}` : 'Loten'}
          <span className="cta__arrow">
            <Arrow />
          </span>
        </button>
      </div>
    </main>
  );
}
