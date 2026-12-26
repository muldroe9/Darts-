import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { mergeHistory } from '../store/backup';
import { askPersistent, loadHistory, saveHistory } from '../store/db';
import { BOT_LEVELS, botName, drawFoes, levelOf, MAX_LEVEL } from '../game/bot';
import { inOrder } from '../game/bull';
import {
  cupConfig,
  cupName,
  cupWinner,
  finishGame,
  friendsCup,
  openGames,
  roundName,
  roundOf,
  sidesOf,
  soloCup,
  type Cup,
} from '../game/cup';
import { createMatch, hasProgress, matchScore, rematch, resumeMatch, stopMatch, winnerOf } from '../store/match';
import { matesOf, ownerIndex } from '../store/me';
import { bestsBefore } from '../store/records';
import { setSound, wireSounds } from './sound';
import {
  mergeTrophies,
  newId,
  normalizePrefs,
  storage,
  type AnyConfig,
  type Match,
  type Mode,
  type Prefs,
} from '../store/storage';
import { Sheet } from './components/Controls';
import { TabBar, type Tab } from './components/TabBar';
import { BullScreen } from './screens/BullScreen';
import { CricketScreen } from './screens/CricketScreen';
import { BobsScreen, CheckoutScreen, ClockScreen, KillerScreen, ScoringScreen, ShanghaiScreen } from './screens/Games';
import { CupScreen } from './screens/CupScreen';
import { CupSetup } from './screens/CupSetup';
import { FoeScreen } from './screens/FoeScreen';
import { Home } from './screens/Home';
import { Profile } from './screens/Profile';
import { Result } from './screens/Result';
import { Setup } from './screens/Setup';
import { Stats } from './screens/Stats';
import { X01Screen } from './screens/X01Screen';
import { useBack } from './back';
import { useAppUpdate } from './update';

/** A match against bots that is set up, with the opponents drawn but not settled yet. */
interface Draft {
  mode: Mode;
  players: string[];
  config: AnyConfig;
  bots: (number | null)[];
  bullOff: boolean;
  /** Set when it came from a result: back goes there. */
  from?: string;
}

type View =
  | { name: 'home'; tab?: Tab }
  | { name: 'setup'; mode: Mode; vsBot?: boolean; together?: boolean }
  | { name: 'foe'; draft: Draft }
  | { name: 'bull'; match: Match }
  | { name: 'match' }
  | { name: 'cups' }
  | { name: 'cup' }
  | { name: 'result'; id: string; from?: Tab };

export function App() {
  const [prefs, setPrefs] = useState<Prefs>(storage.loadPrefs);
  const [current, setCurrent] = useState<Match | null>(storage.loadCurrent);
  const [cup, setCup] = useState<Cup | null>(storage.loadCup);
  const [history, setHistory] = useState<Match[]>([]);
  const [loaded, setLoaded] = useState(false);
  /** The history as last handed to the database, so a save writes only what changed. */
  const saved = useRef<Match[]>([]);
  const [view, setViewNow] = useState<View>(() => (storage.loadCurrent() ? { name: 'match' } : { name: 'home' }));

  /**
   * Change screen with a view transition where the browser has one. `also` holds state that belongs to the new
   * screen: it changes in the same step, so the old screen never shows with it.
   */
  const setView = useCallback((v: View, also?: () => void) => {
    const go = () => {
      also?.();
      setViewNow(v);
    };
    type Transition = { ready: Promise<void>; finished: Promise<void> };
    const doc = document as Document & { startViewTransition?: (cb: () => void) => Transition };
    if (doc.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const t = doc.startViewTransition(() => flushSync(go));
      // A skipped animation (a rotation, say) is fine: the screen has changed either way.
      t.ready.catch(() => {});
      t.finished.catch(() => {});
    } else {
      go();
    }
  }, []);
  const [pending, setPending] = useState<{ match: Match; bull: boolean } | null>(null);
  // A new version loads on Home, Statistieken, Profiel or a result: never during setup, bullen or a game.
  useAppUpdate((view.name === 'home' || view.name === 'result') && !pending);

  useEffect(() => wireSounds(), []);
  useEffect(() => setSound(prefs.settings.sound), [prefs.settings.sound]);
  useEffect(() => {
    storage.savePrefs(prefs);
  }, [prefs]);
  useEffect(() => {
    storage.saveCurrent(current);
  }, [current]);
  useEffect(() => {
    storage.saveCup(cup);
  }, [cup]);
  useEffect(() => {
    let live = true;
    loadHistory()
      .catch(() => storage.loadHistory())
      .then((list) => {
        if (!live) return;
        saved.current = list;
        // A match finished while loading is newer than what was stored: it wins.
        setHistory((h) => (h.length ? mergeHistory(h, list).history : list));
        setLoaded(true);
        if (list.length) void askPersistent();
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const prev = saved.current;
    saved.current = history;
    saveHistory(prev, history).catch(() => {
      // The database refused (full, or gone): keep the old way as a fallback for this session.
      storage.saveHistory(history);
    });
  }, [history, loaded]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  /** With `bull`, an X01 or Cricket match for two or more opens with bullen for who starts. */
  const begin = useCallback(
    (m: Match, bull: boolean) => {
      if (bull && (m.mode === 'x01' || m.mode === 'cricket') && m.players.length > 1) {
        setView({ name: 'bull', match: m });
        return;
      }
      setView({ name: 'match' }, () => {
        setCurrent(m);
        // A stopped match played on is no longer a finished one.
        setHistory((h) => (h.some((x) => x.id === m.id) ? h.filter((x) => x.id !== m.id) : h));
      });
    },
    [setView],
  );

  /** Stop the match at the board; kept, its visits count in the statistics. */
  const stopCurrent = (keep: boolean) => {
    if (keep && current && hasProgress(current)) {
      const m = stopMatch(current);
      void askPersistent();
      setHistory((h) => [m, ...h.filter((x) => x.id !== m.id)]);
    }
    setCurrent(null);
  };

  /** Starting a new match while one is unfinished asks first. */
  const start = useCallback(
    (m: Match, bull: boolean) => {
      if (current && hasProgress(current) && winnerOf(current) === null) setPending({ match: m, bull });
      else begin(m, bull);
    },
    [current, begin],
  );

  /** Every change to the match at the board passes here, so history stays in step with undo. */
  const update = useCallback((m: Match) => {
    const won = winnerOf(m) !== null;
    if (won) void askPersistent();
    const next: Match = won ? { ...m, finishedAt: m.finishedAt ?? Date.now() } : { ...m, finishedAt: undefined };
    setCurrent(next);
    setHistory((h) => {
      const rest = h.filter((x) => x.id !== next.id);
      return won ? [next, ...rest] : rest;
    });
  }, []);

  /** The match at the board is the final of the tournament going on. */
  const cupFinal = !!cup && !!current?.cup && current.cup.id === cup.id && current.cup.game === cup.games.length - 1;
  const leaveMatch = useCallback(() => {
    if (current && winnerOf(current) !== null) {
      // After the final of a tournament the cup itself is the result.
      if (cupFinal) return setView({ name: 'cup' }, () => setCurrent(null));
      setView({ name: 'result', id: current.id }, () => setCurrent(null));
    } else {
      setView({ name: 'home' });
    }
  }, [current, cupFinal, setView]);

  // A finished tournament game goes in the bracket once it has left the board: until then its last visit can
  // still be taken back. Read from the history, so closing the app in between loses nothing.
  // Before painting, so the cup never shows without its last result.
  useLayoutEffect(() => {
    if (!cup) return;
    const m = history.find(
      (x) =>
        x.cup?.id === cup.id && !x.stopped && x.id !== current?.id && openGames(cup).includes(x.cup.game) && winnerOf(x) !== null,
    );
    if (!m?.cup) return;
    const { game, seats } = m.cup;
    const legs = matchScore(m);
    const next = finishGame(cup, game, sidesOf(cup, game).map((side) => legs[seats.indexOf(side!)]) as [number, number]);
    setCup(next);
    const w = cupWinner(next);
    if (w !== null && next.entrants[w].bot === null) {
      const trophy = { id: next.id, cup: next.cup, name: next.entrants[w].name, at: m.finishedAt ?? Date.now() };
      setPrefs((p) => ({ ...p, trophies: mergeTrophies(p.trophies, [trophy]) }));
    }
  }, [cup, current, history]);

  /** The bots of the last matches, newest first: they stay out of the next draw where they can. */
  const recentBots = () => history.flatMap((m) => m.bots?.filter((b) => b !== null) ?? []).slice(0, 2);

  /** The draft with these bots: remembered for next time, then on to the board. */
  const startDraft = (d: Draft, bots: (number | null)[]) => {
    const players = d.players.map((n, i) => {
      const bot = bots[i];
      return bot === null ? n : botName(bot, prefs.botNames);
    });
    setPrefs((p) => ({ ...p, players, bots }));
    start(createMatch(d.mode, players, d.config, bots), d.bullOff);
  };

  const saveSetup = (mode: Mode, players: string[], config: AnyConfig, levels: (number | null)[], bullOff: boolean) => {
    const bots = drawFoes(levels, recentBots());
    // The party games have no bots: the bots picked for X01 and Cricket stay in the prefs for next time.
    setPrefs((p) => ({
      ...p,
      players,
      ...(mode === 'x01' || mode === 'cricket'
        ? { bots, bullOff, lastMode: mode, mates: matesOf(players, levels) ?? p.mates }
        : {}),
      [mode]: config,
    }));
    if (bots.some((b) => b !== null)) setView({ name: 'foe', draft: { mode, players, config, bots, bullOff } });
    else start(createMatch(mode, players, config, bots), bullOff);
  };

  /** Play a game of the tournament: go on with it when it was started before, else begin it. */
  const playCup = (c: Cup, game: number) => {
    const mine = (m: Match | null) => m?.cup?.id === c.id && m.cup.game === game;
    if (current && mine(current)) return setView({ name: 'match' });
    const kept = history.find((m) => m.stopped && mine(m));
    if (kept) return start(resumeMatch(kept), false);
    const round = roundOf(c, game);
    const sides = sidesOf(c, game) as [number, number];
    // Without bullen the start changes sides every round.
    const seats = round % 2 ? [sides[1], sides[0]] : sides;
    const bots = seats.map((s) => c.entrants[s].bot);
    const players = seats.map((s, i) => (bots[i] === null ? c.entrants[s].name : botName(bots[i], prefs.botNames)));
    const title = `${cupName(c)} · ${roundName(c, round).toLowerCase()}`;
    start({ ...createMatch('x01', players, cupConfig(c, game), bots), cup: { id: c.id, game, seats, title } }, prefs.bullOff);
  };

  // What the owner has to beat in this match; the match itself never counts.
  const bests = useMemo(
    () => (current ? bestsBefore(history, { ...current, finishedAt: undefined }, prefs.name) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a visit does not change what came before the match
    [history, current?.id, prefs.name],
  );

  /** A tournament that is over is put away on the way out. */
  const leaveCup = () => setView({ name: 'home' }, () => cup && cupWinner(cup) !== null && setCup(null));

  let screen;
  if (view.name === 'setup') {
    screen = (
      <Setup
        mode={view.mode}
        vsBot={view.vsBot}
        together={view.together}
        prefs={prefs}
        history={history}
        onBack={() => setView({ name: 'home' })}
        onStart={saveSetup}
      />
    );
  } else if (view.name === 'foe') {
    const { draft } = view;
    screen = (
      <FoeScreen
        bots={draft.bots}
        bullOff={draft.bullOff}
        prefs={prefs}
        history={history}
        onBack={() => setView(draft.from ? { name: 'result', id: draft.from } : { name: 'setup', mode: draft.mode })}
        onStart={(bots) => startDraft(draft, bots)}
      />
    );
  } else if (view.name === 'bull') {
    const m = view.match;
    screen = (
      <BullScreen
        match={m}
        settings={prefs.settings}
        onBack={() => setView(m.cup ? { name: 'cup' } : { name: 'setup', mode: m.mode })}
        onDone={(order) => {
          // Killer deals numbers per seat, but only X01 and Cricket get here: their config has nothing per player.
          begin(
            {
              ...m,
              players: inOrder(m.players, order),
              bots: m.bots && inOrder(m.bots, order),
              startedAt: Date.now(),
              ...(m.cup ? { cup: { ...m.cup, seats: inOrder(m.cup.seats, order) } } : {}),
            },
            false,
          );
        }}
      />
    );
  } else if (view.name === 'cups') {
    screen = (
      <CupSetup
        prefs={prefs}
        history={history}
        onBack={() => setView({ name: 'home' })}
        onSolo={(i) => {
          const next = soloCup(newId(), i, prefs.name.trim() || 'Speler 1');
          setView({ name: 'cup' }, () => setCup(next));
        }}
        onFriends={(friends) => {
          const next = friendsCup(newId(), friends);
          setPrefs((p) => ({ ...p, friends }));
          setView({ name: 'cup' }, () => setCup(next));
        }}
      />
    );
  } else if (view.name === 'cup' && cup) {
    screen = (
      <CupScreen
        cup={cup}
        botNames={prefs.botNames}
        started={(game) =>
          [current, ...history].some(
            (m) => m?.cup?.id === cup.id && m.cup.game === game && winnerOf(m) === null && hasProgress(m),
          )
        }
        onPlay={(game) => playCup(cup, game)}
        onHome={leaveCup}
        onAgain={() => setView({ name: 'cups' }, () => setCup(null))}
        onStop={() =>
          setView({ name: 'home' }, () => {
            // The game at the board belongs to the tournament and stops with it.
            if (current?.cup?.id === cup.id) stopCurrent(true);
            setCup(null);
          })
        }
      />
    );
  } else if (view.name === 'match' && current) {
    const m = current;
    const common = { onChange: update, onLeave: leaveMatch };
    switch (m.mode) {
      case 'x01':
        screen = (
          <X01Screen
            after={
              cupFinal
                ? m.players.some((_, i) => winnerOf(m) === i && !m.bots?.[i])
                  ? 'Naar de beker'
                  : 'Naar het schema'
                : undefined
            }
            match={m}
            bests={bests}
            settings={prefs.settings}
            {...common}
          />
        );
        break;
      case 'cricket':
        screen = <CricketScreen match={m} settings={prefs.settings} {...common} />;
        break;
      case 'clock':
        screen = <ClockScreen match={m} {...common} />;
        break;
      case 'bobs27':
        screen = <BobsScreen match={m} {...common} />;
        break;
      case 'checkout':
        screen = <CheckoutScreen match={m} {...common} />;
        break;
      case 'scoring':
        screen = <ScoringScreen match={m} settings={prefs.settings} {...common} />;
        break;
      case 'shanghai':
        screen = <ShanghaiScreen match={m} {...common} />;
        break;
      case 'killer':
        screen = <KillerScreen match={m} {...common} />;
        break;
    }
  } else if (view.name === 'result') {
    const m = history.find((x) => x.id === view.id);
    screen = m ? (
      <Result
        match={m}
        history={history}
        name={prefs.name}
        onResume={() => start(resumeMatch(m), false)}
        onHome={() => setView({ name: 'home', tab: view.from })}
        onRematch={() => {
          // The bots play under the name they have now.
          const players = m.players.map((n, i) => (m.bots?.[i] ? botName(m.bots[i], prefs.botNames) : n));
          start(rematch({ ...m, players }), false);
        }}
        next={view.from || m.cup ? undefined : nextStep(m)}
        onCup={!view.from && !m.stopped && m.cup && m.cup.id === cup?.id ? () => setView({ name: 'cup' }) : undefined}
      />
    ) : null;
  }

  /** After beating a bot, one tap to the next step of the ladder, with the same players and rules. */
  function nextStep(m: Match) {
    if (m.mode !== 'x01' && m.mode !== 'cricket') return undefined;
    const botAt = (m.bots ?? []).map((b, i) => (b === null || b === undefined ? -1 : i)).filter((i) => i >= 0);
    if (botAt.length !== 1) return undefined;
    const level = levelOf(m.bots![botAt[0]]!);
    const me = ownerIndex(m, prefs.name);
    if (level >= MAX_LEVEL || me === null || winnerOf(m) !== me) return undefined;
    return {
      average: BOT_LEVELS[level].average,
      onPlay: () => {
        const levels = m.players.map((_, i) => (i === botAt[0] ? level + 1 : null));
        const { mode, players, config } = m;
        setView({
          name: 'foe',
          draft: { mode, players, config, bots: drawFoes(levels, recentBots()), bullOff: prefs.bullOff, from: m.id },
        });
      },
    };
  }

  const back = () => {
    if (view.name === 'match') leaveMatch();
    else if (view.name === 'foe')
      setView(view.draft.from ? { name: 'result', id: view.draft.from } : { name: 'setup', mode: view.draft.mode });
    else if (view.name === 'bull') setView(view.match.cup ? { name: 'cup' } : { name: 'setup', mode: view.match.mode });
    else if (view.name === 'result') setView({ name: 'home', tab: view.from });
    else if (view.name === 'cup') leaveCup();
    else setView({ name: 'home' });
  };
  const onStart = view.name === 'home' && (view.tab ?? 'start') === 'start';
  useBack(onStart ? 0 : view.name === 'foe' || view.name === 'bull' || (view.name === 'result' && view.from) ? 2 : 1, back);

  const tab: Tab = view.name === 'home' ? (view.tab ?? 'start') : 'start';
  const goTab = (t: Tab) => setView({ name: 'home', tab: t });

  if (!screen && tab === 'stats') {
    screen = (
      <Stats
        onPlay={() => goTab('start')}
        onGoals={(goals) => setPrefs((p) => ({ ...p, goals }))}
        prefs={prefs}
        history={history}
        onOpen={(id) => setView({ name: 'result', id, from: 'stats' })}
      />
    );
  } else if (!screen && tab === 'profile') {
    screen = (
      <Profile
        prefs={prefs}
        history={history}
        current={current}
        onName={(name) => setPrefs((p) => ({ ...p, name }))}
        onSettings={(settings) => setPrefs((p) => ({ ...p, settings }))}
        onBackedUp={() => setPrefs((p) => ({ ...p, lastBackup: Date.now() }))}
        onBotNames={(botNames) => setPrefs((p) => normalizePrefs({ ...p, botNames }))}
        onRestore={(incoming, saved) => {
          setHistory((h) => mergeHistory(h, incoming).history);
          if (saved?.trophies) setPrefs((p) => ({ ...p, trophies: mergeTrophies(p.trophies, saved.trophies ?? []) }));
          // A new phone has no name or settings yet: take them from the back-up.
          if (saved && !prefs.name.trim()) {
            setPrefs((p) => normalizePrefs({ ...p, ...saved, trophies: p.trophies }));
          }
        }}
        onWipe={() => {
          setHistory([]);
          setCurrent(null);
          setCup(null);
          setPrefs((p) => ({ ...p, trophies: [] }));
        }}
      />
    );
  }

  // The tab bar belongs to the three main screens, not to setup, a match or a result.
  const withTabs = !screen || view.name === 'home';

  screen ??= (
    <Home
      prefs={prefs}
      current={current}
      history={history}
      onQuickStart={() => {
        // Always alone: the owner, else the first person set up last time.
        const me = prefs.name.trim() || prefs.players.find((_, i) => (prefs.bots[i] ?? null) === null) || 'Speler 1';
        start(createMatch('x01', [me], prefs.x01), false);
      }}
      onResume={() => setView({ name: 'match' })}
      onStop={stopCurrent}
      onSetup={(mode) => setView({ name: 'setup', mode })}
      onVsBot={() => setView({ name: 'setup', mode: prefs.lastMode, vsBot: true })}
      onTogether={() => setView({ name: 'setup', mode: prefs.lastMode, together: true })}
      cup={cup}
      onCup={() => setView({ name: cup ? 'cup' : 'cups' })}
      onProfile={() => goTab('profile')}
      onHideInstallTip={() => setPrefs((p) => ({ ...p, hideInstallTip: true }))}
    />
  );

  return (
    <>
      {screen}
      {withTabs && <TabBar tab={tab} onTab={goTab} />}
      {pending && (
        <Sheet
          title="Er loopt nog een wedstrijd"
          text="Bewaar je de lopende, dan kun je hem later afmaken."
          onClose={() => setPending(null)}
        >
          <button
            type="button"
            className="btn btn--volt press"
            onClick={() => {
              stopCurrent(true);
              begin(pending.match, pending.bull);
              setPending(null);
            }}
          >
            Bewaren en nieuwe starten
          </button>
          <button
            type="button"
            className="btn press"
            onClick={() => {
              setPending(null);
              setView({ name: 'match' });
            }}
          >
            Verder met de lopende
          </button>
          <button
            type="button"
            className="btn btn--danger press"
            onClick={() => {
              stopCurrent(false);
              begin(pending.match, pending.bull);
              setPending(null);
            }}
          >
            Lopende weggooien
          </button>
        </Sheet>
      )}
    </>
  );
}
