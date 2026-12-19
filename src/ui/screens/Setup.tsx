import { useState } from 'react';
import { fmt2 } from '../../game/stats';
import { BOT_LEVELS, MAX_LEVEL, MIN_LEVEL, botName } from '../../game/bot';
import type { CricketConfig } from '../../game/cricket';
import type { X01Config } from '../../game/x01';
import type { Mode, Prefs } from '../../store/storage';
import { Segmented, Stepper } from '../components/Controls';
import { Arrow, Back, Bot, Close, Minus, Plus, Shuffle } from '../components/Icons';

const MAX_PLAYERS = 6;
const DEFAULT_BOT = 5;

type Entry = { name: string; bot: number | null };

export function Setup(props: {
  mode: Mode;
  /** Open with one person against a bot, at the level played last. */
  vsBot?: boolean;
  prefs: Prefs;
  onBack: () => void;
  onStart: (mode: Mode, players: string[], config: X01Config | CricketConfig, bots: (number | null)[]) => void;
}) {
  const { mode } = props;
  const [entries, setEntries] = useState<Entry[]>(() => {
    const saved = props.prefs.players.map((name, i) => {
      const bot = props.prefs.bots[i] ?? null;
      return { name: bot === null ? name : '', bot };
    });
    // The owner throws first under their own name, unless a real name is already there.
    const me = props.prefs.name.trim();
    const first = saved.findIndex((e) => e.bot === null);
    if (
      me &&
      first >= 0 &&
      (!saved[first].name.trim() || /^Speler \d+$/.test(saved[first].name)) &&
      !saved.some((e) => e.name === me)
    )
      saved[first] = { ...saved[first], name: me };
    if (!props.vsBot) return saved;
    const person = saved.find((e) => e.bot === null) ?? { name: me, bot: null };
    const level = saved.find((e) => e.bot !== null)?.bot ?? DEFAULT_BOT;
    return [person, { name: '', bot: level }];
  });
  const [x01, setX01] = useState<X01Config>(props.prefs.x01);
  const [cricket, setCricket] = useState<CricketConfig>(props.prefs.cricket);
  const [useSets, setUseSets] = useState(props.prefs.x01.setsToWin > 1);

  const names = entries.map((e, i) => (e.bot !== null ? botName(e.bot) : e.name.trim() || `Speler ${i + 1}`));
  const hasPerson = entries.some((e) => e.bot === null);
  const full = entries.length >= MAX_PLAYERS;

  const patch = (i: number, e: Partial<Entry>) => setEntries((es) => es.map((x, j) => (j === i ? { ...x, ...e } : x)));
  const addPerson = () => setEntries((es) => [...es, { name: '', bot: null }].slice(0, MAX_PLAYERS));
  const addBot = () => setEntries((es) => [...es, { name: '', bot: DEFAULT_BOT }].slice(0, MAX_PLAYERS));
  const remove = (i: number) => setEntries((es) => es.filter((_, j) => j !== i));
  const rotate = () => setEntries((es) => [...es.slice(1), es[0]]);

  const start = () => {
    if (!hasPerson) return;
    const bots = entries.map((e) => e.bot);
    if (mode === 'x01') props.onStart(mode, names, { ...x01, setsToWin: useSets ? Math.max(2, x01.setsToWin) : 1 }, bots);
    else props.onStart(mode, names, cricket, bots);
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
            {entries.map((e, i) => (
              <div className="player" role="listitem" key={i}>
                <span className={`player__badge${i === 0 ? ' player__badge--first' : ''}`} aria-hidden>
                  {e.bot !== null ? <Bot size={18} /> : i + 1}
                </span>
                {e.bot === null ? (
                  <input
                    className="player__input"
                    value={e.name}
                    placeholder={`Speler ${i + 1}`}
                    aria-label={`Naam speler ${i + 1}`}
                    maxLength={16}
                    autoComplete="off"
                    enterKeyHint="done"
                    onChange={(ev) => patch(i, { name: ev.target.value })}
                    onFocus={(ev) => ev.target.select()}
                  />
                ) : (
                  <>
                    <span className="player__bot">
                      <span className="player__bot-name">{botName(e.bot)}</span>
                      <span className="player__bot-sub num">
                        <span className="meter" aria-hidden>
                          {BOT_LEVELS.map((l) => (
                            <span key={l.level} className={`meter__bar${l.level <= e.bot! ? ' meter__bar--on' : ''}`} />
                          ))}
                        </span>
                        {mode === 'cricket'
                          ? `±${fmt2(BOT_LEVELS[e.bot - 1].mpr).replace(/0$/, '')} per ronde`
                          : `gem. ±${BOT_LEVELS[e.bot - 1].average}`}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="stepper__btn press"
                      aria-label={`${names[i]}: makkelijker`}
                      disabled={e.bot <= MIN_LEVEL}
                      onClick={() => patch(i, { bot: e.bot! - 1 })}
                    >
                      <Minus size={16} />
                    </button>
                    <button
                      type="button"
                      className="stepper__btn press"
                      aria-label={`${names[i]}: sterker`}
                      disabled={e.bot >= MAX_LEVEL}
                      onClick={() => patch(i, { bot: e.bot! + 1 })}
                    >
                      <Plus size={16} />
                    </button>
                  </>
                )}
                {entries.length > 1 && (
                  <button
                    type="button"
                    className="icon-btn press"
                    aria-label={`${names[i]} verwijderen`}
                    onClick={() => remove(i)}
                  >
                    <Close size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="player-actions">
            <button type="button" className="btn btn--staal press" disabled={full} onClick={addPerson}>
              <Plus size={16} /> Speler
            </button>
            <button type="button" className="btn btn--staal press" disabled={full} onClick={addBot}>
              <Bot size={18} /> Bot
            </button>
            <button type="button" className="btn btn--staal press" disabled={entries.length < 2} onClick={rotate}>
              <Shuffle size={16} /> Begint
            </button>
          </div>
          <p className="hint">
            {hasPerson
              ? `${names[0]} gooit de eerste leg. Daarna begint steeds de volgende.`
              : 'Voeg minstens één speler toe die zelf gooit.'}
          </p>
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
        <button type="button" className="cta press" disabled={!hasPerson} onClick={start}>
          Start
          <span className="cta__arrow">
            <Arrow />
          </span>
        </button>
      </div>
    </main>
  );
}
