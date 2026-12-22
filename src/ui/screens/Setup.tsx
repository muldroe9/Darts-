import { useMemo, useRef, useState } from 'react';
import { fmt2 } from '../../game/stats';
import { BOT_LEVELS, MAX_LEVEL, MIN_LEVEL, botName, drawBot, levelOf, persona, rosterAt, tier } from '../../game/bot';
import type { CricketConfig } from '../../game/cricket';
import type { Bobs27Config, ClockConfig, KillerConfig, ShanghaiConfig } from '../../game/party';
import type { CheckoutConfig, ScoringConfig } from '../../game/training';
import type { X01Config } from '../../game/x01';
import { MODE_NAME } from '../../store/match';
import { botRecords } from '../../store/me';
import { isGameMode, type AnyConfig, type Configs, type Match, type Mode, type Prefs } from '../../store/storage';
import { BotFace } from '../components/Art';
import { Segmented, Stepper } from '../components/Controls';
import { Arrow, Back, Close, Grip, Minus, Plus, Shuffle } from '../components/Icons';
import { useSortable } from '../useSortable';

const MAX_PLAYERS = 6;
/** Without a bot played before, the ladder starts at the bottom. */
const FIRST_LEVEL = 1;

/** `key` follows a row when it is dragged to another place. */
type Entry = { name: string; bot: number | null; key: number };
type Seat = Omit<Entry, 'key'>;
let nextKey = 0;
const seat = (e: Seat): Entry => ({ ...e, key: nextKey++ });

export function Setup(props: {
  mode: Mode;
  /** Open with one person against somebody new, at the level played last. */
  vsBot?: boolean;
  /** Open for people only: the bots of last time stay out. */
  together?: boolean;
  prefs: Prefs;
  history: Match[];
  onBack: () => void;
  onStart: (mode: Mode, players: string[], config: AnyConfig, bots: (number | null)[], bullOff: boolean) => void;
}) {
  const { mode } = props;
  const game = isGameMode(mode);
  // The bots of the last matches, newest first: the level carries on, the last two stay out of the draw.
  const lastBots = props.history.flatMap((m) => m.bots?.filter((b) => b !== null) ?? []).slice(0, 2);
  const lastLevel = lastBots.length ? levelOf(lastBots[0]) : FIRST_LEVEL;
  const [entries, setEntries] = useState<Entry[]>(() => {
    const seats = (): Seat[] => {
      let saved: Seat[] = props.prefs.players.map((name, i) => {
        const bot = props.prefs.bots[i] ?? null;
        return { name: bot === null ? name : '', bot };
      });
      // The practice and party games are for people at the board only, and so is playing together.
      if (game || props.together) {
        saved = saved.filter((e) => e.bot === null);
        // A practice game does not drag along an unnamed second player: alone is the usual way to practise.
        if (game) saved = saved.filter((e, i) => i === 0 || (e.name.trim() && !/^Speler \d+$/.test(e.name.trim())));
        if (!saved.length) saved = [{ name: '', bot: null }];
        if (props.together && saved.length < 2) saved = [...saved, { name: '', bot: null }];
      }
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
      const before = saved.find((e) => e.bot !== null)?.bot ?? null;
      const level = before === null ? lastLevel : levelOf(before);
      return [person, { name: '', bot: drawNew(level, before === null ? lastBots : [before, ...lastBots]) }];
    };
    return seats().map(seat);
  });
  const [x01, setX01] = useState<X01Config>(props.prefs.x01);
  const [cricket, setCricket] = useState<CricketConfig>(props.prefs.cricket);
  const [useSets, setUseSets] = useState(props.prefs.x01.setsToWin > 1);
  const [clock, setClock] = useState<ClockConfig>(props.prefs.clock);
  const [bobs, setBobs] = useState<Bobs27Config>(props.prefs.bobs27);
  const [checkout, setCheckout] = useState<CheckoutConfig>(props.prefs.checkout);
  const [scoring, setScoring] = useState<ScoringConfig>(props.prefs.scoring);
  const [shanghai, setShanghai] = useState<ShanghaiConfig>(props.prefs.shanghai);
  const [killer, setKiller] = useState<Configs['killer']>(props.prefs.killer);
  const [bull, setBull] = useState(props.prefs.bullOff);

  const names = entries.map((e, i) =>
    e.bot !== null ? botName(e.bot, props.prefs.botNames) : e.name.trim() || `Speler ${i + 1}`,
  );
  const ladder = useMemo(() => botRecords(props.history, props.prefs.name), [props.history, props.prefs.name]);
  const soloBot = entries.filter((e) => e.bot !== null).length === 1 ? entries.find((e) => e.bot !== null)!.bot! : null;
  const hasPerson = entries.some((e) => e.bot === null);
  const needTwo = mode === 'killer' && entries.length < 2;
  const ready = hasPerson && !needTwo;
  const full = entries.length >= MAX_PLAYERS;
  const bulling = !game && bull && entries.length > 1;

  const patch = (i: number, e: Partial<Entry>) => setEntries((es) => es.map((x, j) => (j === i ? { ...x, ...e } : x)));
  const addPerson = () => setEntries((es) => [...es, seat({ name: '', bot: null })].slice(0, MAX_PLAYERS));
  const inPlay = (es: Entry[]) => es.flatMap((e) => (e.bot === null ? [] : [e.bot]));
  const addBot = () => {
    const taken = inPlay(entries);
    const level = taken.length ? levelOf(taken[taken.length - 1]) : lastLevel;
    setEntries([...entries, seat({ name: '', bot: drawBot(level, taken) })].slice(0, MAX_PLAYERS));
  };
  /** Who came by in the draw already: everybody on a level gets a turn before somebody comes back. */
  const seen = useRef<number[]>([]);
  /** Another opponent for seat `i`, `step` levels up or down; never somebody who is already in the match. */
  const redraw = (i: number, step = 0) => {
    const now = entries[i].bot;
    if (now === null) return;
    const taken = inPlay(entries);
    const level = levelOf(now) + step;
    if (!rosterAt(level).some((p) => !taken.includes(p.id) && !seen.current.includes(p.id))) {
      seen.current = seen.current.filter((b) => levelOf(b) !== level);
    }
    const bot = drawBot(level, [...taken, ...seen.current]);
    seen.current = [...seen.current, now, bot];
    patch(i, { bot });
  };
  const remove = (i: number) => setEntries((es) => es.filter((_, j) => j !== i));
  const sort = useSortable(entries.length, (from, to) =>
    setEntries((es) => {
      const next = [...es];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    }),
  );

  const start = () => {
    if (!ready) return;
    const bots = entries.map((e) => e.bot);
    const config: Record<Mode, AnyConfig> = {
      x01: { ...x01, setsToWin: useSets ? Math.max(2, x01.setsToWin) : 1 },
      cricket,
      clock,
      bobs27: bobs,
      checkout,
      scoring,
      shanghai,
      killer,
    };
    props.onStart(mode, names, config[mode], bots, bull);
  };

  return (
    <main className="screen">
      <header className="topbar">
        <button type="button" className="round-btn press" aria-label="Terug" onClick={props.onBack}>
          <Back />
        </button>
        <span className="topbar__title x">{game ? 'Nieuw spel' : 'Nieuwe wedstrijd'}</span>
        <span />
      </header>

      <div className="setup">
        <h1 className="setup__title x">{MODE_NAME[mode]}</h1>

        <div className="field">
          <span className="label" id="players-label">
            Spelers
          </span>
          <div className="players" role="list" aria-labelledby="players-label">
            {entries.map((e, i) => (
              <div className="player" role="listitem" key={e.key} {...sort.row(i)}>
                {entries.length > 1 && (
                  <button
                    type="button"
                    className="player__grip"
                    aria-label={`${names[i]}, plaats ${i + 1} van ${entries.length}. Sleep of gebruik de pijltjestoetsen.`}
                    {...sort.handle(i)}
                  >
                    <Grip size={16} />
                  </button>
                )}
                <span
                  className={`player__badge${e.bot !== null ? ` player__badge--bot tier-${tier(e.bot)}` : sort.placeOf(i) === 0 ? ' player__badge--first' : ''}`}
                  aria-hidden
                >
                  {e.bot !== null ? <BotFace bot={e.bot} size={22} /> : sort.placeOf(i) + 1}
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
                    <button
                      type="button"
                      className="player__bot press"
                      aria-label={`${names[i]}: andere tegenstander`}
                      disabled={rosterAt(levelOf(e.bot)).length < 2}
                      onClick={() => redraw(i)}
                    >
                      <span className="player__bot-name">
                        {names[i]}
                        {persona(e.bot).top && <span className="player__top">top</span>}
                      </span>
                      <span className="player__bot-sub num">
                        <span className="meter" aria-hidden>
                          {BOT_LEVELS.map((l) => (
                            <span key={l.level} className={`meter__bar${l.level <= levelOf(e.bot!) ? ' meter__bar--on' : ''}`} />
                          ))}
                        </span>
                        {mode === 'cricket'
                          ? `±${fmt2(BOT_LEVELS[levelOf(e.bot) - 1].mpr).replace(/0$/, '')} / ronde`
                          : `gem. ±${BOT_LEVELS[levelOf(e.bot) - 1].average}`}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="stepper__btn press"
                      aria-label={`${names[i]}: makkelijker`}
                      disabled={levelOf(e.bot) <= MIN_LEVEL}
                      onClick={() => redraw(i, -1)}
                    >
                      <Minus size={16} />
                    </button>
                    <button
                      type="button"
                      className="stepper__btn press"
                      aria-label={`${names[i]}: sterker`}
                      disabled={levelOf(e.bot) >= MAX_LEVEL}
                      onClick={() => redraw(i, 1)}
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
          <div className={`player-actions${game ? ' player-actions--one' : ''}`}>
            <button type="button" className="btn btn--staal press" disabled={full} onClick={addPerson}>
              <Plus size={16} /> Speler
            </button>
            {!game && (
              <button type="button" className="btn btn--staal press" disabled={full} onClick={addBot}>
                <Plus size={16} /> Bot
              </button>
            )}
          </div>
          <p className="hint">
            {!hasPerson
              ? 'Voeg minstens één speler toe die zelf gooit.'
              : needTwo
                ? 'Killer speel je met minstens twee spelers.'
                : game
                  ? entries.length === 1
                    ? 'Alleen trainen kan ook: je speelt tegen je eigen score.'
                    : `${names[0]} begint.`
                  : bulling
                    ? 'Wie het dichtst bij de bull gooit, begint de eerste leg. Daarna begint steeds de volgende.'
                    : `${names[0]} gooit de eerste leg. Daarna begint steeds de volgende.`}
          </p>
        </div>

        {soloBot !== null && (
          <section className={`foe tier-${tier(soloBot)}`} aria-label="Tegenstander">
            <span className="foe__face">
              <BotFace bot={soloBot} size={44} />
            </span>
            <span className="foe__text">
              <span className="foe__kicker">
                Trede {levelOf(soloBot)} van {MAX_LEVEL}
                {persona(soloBot).top ? ' · topspeler' : ''}
              </span>
              <span className="foe__name x">
                {props.prefs.botNames[soloBot]?.trim() || (persona(soloBot).full ?? persona(soloBot).name)}
              </span>
              <span className="foe__line">{persona(soloBot).line}</span>
              <span className="foe__record num">{recordText(ladder.records.get(soloBot))}</span>
            </span>
            <span className="foe__ladder" aria-label={`Hoogste verslagen trede: ${ladder.top || 'nog geen'}`}>
              {BOT_LEVELS.map((l) => (
                <span
                  key={l.level}
                  className={`foe__step${l.level <= ladder.top ? ' foe__step--won' : ''}${l.level === levelOf(soloBot) ? ' foe__step--now' : ''}`}
                />
              ))}
            </span>
            {rosterAt(levelOf(soloBot)).length > 1 && (
              <button
                type="button"
                className="btn btn--staal foe__draw press"
                onClick={() => redraw(entries.findIndex((e) => e.bot !== null))}
              >
                <Shuffle size={16} /> Andere tegenstander
              </button>
            )}
          </section>
        )}

        {!game && entries.length > 1 && (
          <div className="field">
            <span className="label">Wie begint</span>
            <Segmented
              label="Wie begint"
              value={bull ? 'bull' : 'order'}
              options={[
                { value: 'bull', label: 'Bullen' },
                { value: 'order', label: 'Op volgorde' },
              ]}
              onChange={(v) => setBull(v === 'bull')}
            />
          </div>
        )}

        {mode === 'clock' && (
          <>
            <div className="field">
              <span className="label">Wat telt</span>
              <Segmented
                label="Wat telt als raak"
                value={clock.hit}
                options={[
                  { value: 'single', label: 'Alles' },
                  { value: 'double', label: 'Dubbels' },
                  { value: 'triple', label: 'Triples' },
                ]}
                onChange={(hit) => setClock({ ...clock, hit })}
              />
              <p className="hint">
                {clock.hit === 'single'
                  ? 'Gooi 1 tot en met 20 op volgorde. Elk vak van het nummer telt.'
                  : clock.hit === 'double'
                    ? 'Gooi de dubbels op volgorde, van D1 tot D20.'
                    : 'Gooi de triples op volgorde, van T1 tot T20. Zwaar, maar goed voor je scoren.'}{' '}
                {entries.length > 1
                  ? 'Is iemand rond, dan maakt de rest de ronde af. De minste pijlen wint.'
                  : 'Rond in zo min mogelijk pijlen.'}
              </p>
            </div>
            {clock.hit === 'single' && (
              <div className="field">
                <span className="label">Sprongen</span>
                <Segmented
                  label="Sprongen"
                  value={clock.jumps ? 'ja' : 'nee'}
                  options={[
                    { value: 'nee', label: 'Uit' },
                    { value: 'ja', label: 'Aan' },
                  ]}
                  onChange={(v) => setClock({ ...clock, jumps: v === 'ja' })}
                />
                <p className="hint">Met sprongen schuif je met een dubbel twee nummers op en met een triple drie.</p>
              </div>
            )}
            {clock.hit !== 'triple' && (
              <div className="field">
                <span className="label">Bull</span>
                <Segmented
                  label="Bull"
                  value={clock.bull ? 'bull' : '20'}
                  options={[
                    { value: '20', label: 'Zonder bull' },
                    { value: 'bull', label: 'Met bull' },
                  ]}
                  onChange={(v) => setClock({ ...clock, bull: v === 'bull' })}
                />
              </div>
            )}
          </>
        )}
        {mode === 'checkout' && (
          <>
            <div className="field">
              <span className="label">Begin op</span>
              <Segmented
                label="Begin op"
                value={String(checkout.start)}
                options={[
                  { value: '61', label: '61' },
                  { value: '81', label: '81' },
                  { value: '121', label: '121' },
                ]}
                onChange={(v) => setCheckout({ ...checkout, start: Number(v) as CheckoutConfig['start'] })}
              />
              <p className="hint">
                Negen pijlen om de finish uit te gooien. Gelukt, dan één hoger; niet gelukt, dan één lager, maar nooit onder je
                begin. Hoe hoog kom je?
              </p>
            </div>
            <div className="field">
              <span className="label">Pogingen</span>
              <Segmented
                label="Pogingen"
                value={String(checkout.attempts)}
                options={[
                  { value: '10', label: '10' },
                  { value: '20', label: '20' },
                ]}
                onChange={(v) => setCheckout({ ...checkout, attempts: v === '20' ? 20 : 10 })}
              />
            </div>
          </>
        )}
        {mode === 'scoring' && (
          <div className="field">
            <span className="label">Beurten</span>
            <Segmented
              label="Beurten"
              value={String(scoring.visits)}
              options={[
                { value: '10', label: '10' },
                { value: '20', label: '20' },
              ]}
              onChange={(v) => setScoring({ visits: v === '20' ? 20 : 10 })}
            />
            <p className="hint">
              Gooi op de T20 en tel elke beurt van drie pijlen. Je ziet je gemiddelde en je 100+, 140+ en 180's.
            </p>
          </div>
        )}
        {mode === 'bobs27' && (
          <div className="field">
            <span className="label">Rondes</span>
            <Segmented
              label="Rondes"
              value={bobs.bull ? 'bull' : '20'}
              options={[
                { value: '20', label: 'D1 tot D20' },
                { value: 'bull', label: 'Met de bull' },
              ]}
              onChange={(v) => setBobs({ bull: v === 'bull' })}
            />
            <p className="hint">
              Je begint met 27 punten. Elke ronde drie pijlen op één dubbel: raak telt de dubbel erbij, niets raak gaat die eraf.
              Onder nul en je ligt eruit. Het trainingsspel van de profs voor je dubbels.
            </p>
          </div>
        )}
        {mode === 'shanghai' && (
          <div className="field">
            <span className="label">Rondes</span>
            <Segmented
              label="Rondes"
              display
              value={shanghai.rounds}
              options={[7, 10, 20].map((n) => ({ value: n as ShanghaiConfig['rounds'], label: String(n) }))}
              onChange={(rounds) => setShanghai({ rounds })}
            />
            <p className="hint">
              Ronde 1 op de 1, ronde 2 op de 2, enzovoort. Enkel, dubbel en triple tellen 1, 2 en 3 keer. Raak je ze alle drie in
              één beurt, dan is het Shanghai en win je meteen.
            </p>
          </div>
        )}
        {mode === 'killer' && (
          <div className="field">
            <span className="label">Levens</span>
            <Segmented
              label="Levens"
              display
              value={killer.lives}
              options={[3, 5].map((n) => ({ value: n as KillerConfig['lives'], label: String(n) }))}
              onChange={(lives) => setKiller({ lives })}
            />
            <p className="hint">
              Iedereen krijgt een nummer. Raak eerst je eigen dubbel om killer te worden. Daarna kost elke dubbel van een ander
              die een leven, maar pas op: je eigen dubbel kost jezelf er ook een. Wie als laatste overblijft, wint.
            </p>
          </div>
        )}

        {game ? null : mode === 'x01' ? (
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
        <button type="button" className="cta press" disabled={!ready} onClick={start}>
          Start
          <span className="cta__arrow">
            <Arrow />
          </span>
        </button>
      </div>
    </main>
  );
}

/** Somebody new on a level: not the ones just played, or at least not the very last. */
function drawNew(level: number, recent: number[]): number {
  const free = rosterAt(level).some((p) => !recent.includes(p.id));
  return drawBot(level, free ? recent : recent.slice(0, 1));
}

function recordText(r: { won: number; lost: number } | undefined): string {
  if (!r || r.won + r.lost === 0) return 'Nog nooit tegen gespeeld.';
  return `Jouw stand: ${r.won} gewonnen, ${r.lost} verloren.`;
}
