import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { mergeHistory } from '../store/backup';
import { askPersistent, loadHistory, saveHistory } from '../store/db';
import { rngFor } from '../game/board';
import { botName, drawBot, levelOf, MAX_LEVEL } from '../game/bot';
import { inOrder } from '../game/bull';
import { createMatch, hasProgress, rematch, winnerOf } from '../store/match';
import { ownerIndex } from '../store/me';
import { isGameMode, normalizePrefs, storage, type AnyConfig, type Match, type Mode, type Prefs } from '../store/storage';
import { Sheet } from './components/Controls';
import { TabBar, type Tab } from './components/TabBar';
import { BullScreen } from './screens/BullScreen';
import { CricketScreen } from './screens/CricketScreen';
import { BobsScreen, CheckoutScreen, ClockScreen, KillerScreen, ScoringScreen, ShanghaiScreen } from './screens/Games';
import { Home } from './screens/Home';
import { Profile } from './screens/Profile';
import { Result } from './screens/Result';
import { Setup } from './screens/Setup';
import { Stats } from './screens/Stats';
import { X01Screen } from './screens/X01Screen';
import { useAppUpdate } from './update';

type View =
  | { name: 'home'; tab?: Tab }
  | { name: 'setup'; mode: Mode; vsBot?: boolean; together?: boolean }
  | { name: 'bull'; match: Match }
  | { name: 'match' }
  | { name: 'result'; id: string; from?: Tab };

export function App() {
  const [prefs, setPrefs] = useState<Prefs>(storage.loadPrefs);
  const [current, setCurrent] = useState<Match | null>(storage.loadCurrent);
  const [history, setHistory] = useState<Match[]>([]);
  const [loaded, setLoaded] = useState(false);
  /** The history as last handed to the database, so a save writes only what changed. */
  const saved = useRef<Match[]>([]);
  const [view, setViewNow] = useState<View>(() => (storage.loadCurrent() ? { name: 'match' } : { name: 'home' }));

  /** Change screen with a view transition where the browser has one. */
  const setView = useCallback((v: View) => {
    type Transition = { ready: Promise<void>; finished: Promise<void> };
    const doc = document as Document & { startViewTransition?: (cb: () => void) => Transition };
    if (doc.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const t = doc.startViewTransition(() => flushSync(() => setViewNow(v)));
      // A skipped animation (a rotation, say) is fine: the screen has changed either way.
      t.ready.catch(() => {});
      t.finished.catch(() => {});
    } else {
      setViewNow(v);
    }
  }, []);
  const [pending, setPending] = useState<{ match: Match; bull: boolean } | null>(null);
  // A new version loads on Home, Statistiek, Profiel or a result: never during setup, bullen or a game.
  useAppUpdate((view.name === 'home' || view.name === 'result') && !pending);

  useEffect(() => {
    storage.savePrefs(prefs);
  }, [prefs]);
  useEffect(() => {
    storage.saveCurrent(current);
  }, [current]);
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
      setCurrent(m);
      setView({ name: 'match' });
    },
    [setView],
  );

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

  const leaveMatch = useCallback(() => {
    if (current && winnerOf(current) !== null) {
      setCurrent(null);
      setView({ name: 'result', id: current.id });
    } else {
      setView({ name: 'home' });
    }
  }, [current, setView]);

  const saveSetup = (mode: Mode, players: string[], config: AnyConfig, bots: (number | null)[], bullOff: boolean) => {
    // The party games have no bots: the bots picked for X01 and Cricket stay in the prefs for next time.
    setPrefs((p) => ({ ...p, players, ...(isGameMode(mode) ? {} : { bots, bullOff }), [mode]: config }));
    start(createMatch(mode, players, config, bots), bullOff);
  };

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
  } else if (view.name === 'bull') {
    const m = view.match;
    screen = (
      <BullScreen
        match={m}
        settings={prefs.settings}
        onBack={() => setView({ name: 'setup', mode: m.mode })}
        onDone={(order) => {
          // Killer deals numbers per seat, but only X01 and Cricket get here: their config has nothing per player.
          begin(
            { ...m, players: inOrder(m.players, order), bots: m.bots && inOrder(m.bots, order), startedAt: Date.now() },
            false,
          );
        }}
      />
    );
  } else if (view.name === 'match' && current) {
    const m = current;
    const common = { onChange: update, onLeave: leaveMatch };
    switch (m.mode) {
      case 'x01':
        screen = <X01Screen match={m} settings={prefs.settings} {...common} />;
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
        name={prefs.name}
        onHome={() => setView({ name: 'home', tab: view.from })}
        onRematch={() => {
          // The bots play under the name they have now.
          const players = m.players.map((n, i) => (m.bots?.[i] ? botName(m.bots[i], prefs.botNames) : n));
          start(rematch({ ...m, players }), false);
        }}
        next={view.from ? undefined : nextStep(m)}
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
    // Drawn from the match, so the name on the button stays the same while the screen is open.
    const bot = drawBot(level + 1, [], rngFor(`${m.id}:next`, 0));
    const name = botName(bot, prefs.botNames);
    return {
      name,
      onPlay: () => {
        const players = m.players.map((p, i) => (i === botAt[0] ? name : p));
        const bots = m.players.map((_, i) => (i === botAt[0] ? bot : null));
        setPrefs((p) => ({ ...p, players, bots }));
        start(createMatch(m.mode, players, m.config, bots), prefs.bullOff);
      },
    };
  }

  const tab: Tab = view.name === 'home' ? (view.tab ?? 'start') : 'start';
  const goTab = (t: Tab) => setView({ name: 'home', tab: t });

  if (!screen && tab === 'stats') {
    screen = <Stats prefs={prefs} history={history} onOpen={(id) => setView({ name: 'result', id, from: 'stats' })} />;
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
          // A new phone has no name or settings yet: take them from the back-up.
          if (saved && !prefs.name.trim()) {
            setPrefs((p) => normalizePrefs({ ...p, ...saved }));
          }
        }}
        onWipe={() => {
          setHistory([]);
          setCurrent(null);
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
      onStop={() => setCurrent(null)}
      onSetup={(mode) => setView({ name: 'setup', mode })}
      onVsBot={() => setView({ name: 'setup', mode: 'x01', vsBot: true })}
      onTogether={() => setView({ name: 'setup', mode: 'x01', together: true })}
      onStats={() => goTab('stats')}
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
          text="Als je een nieuwe start, stopt de lopende. Die wordt niet bewaard."
          onClose={() => setPending(null)}
        >
          <button
            type="button"
            className="btn btn--volt press"
            onClick={() => {
              begin(pending.match, pending.bull);
              setPending(null);
            }}
          >
            Nieuwe starten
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
        </Sheet>
      )}
    </>
  );
}
