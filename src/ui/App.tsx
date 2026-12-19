import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import type { CricketConfig } from '../game/cricket';
import type { X01Config } from '../game/x01';
import { createMatch, hasProgress, rematch, winnerOf } from '../store/match';
import { storage, type Match, type Mode, type Prefs } from '../store/storage';
import { Sheet } from './components/Controls';
import { TabBar, type Tab } from './components/TabBar';
import { CricketScreen } from './screens/CricketScreen';
import { Home } from './screens/Home';
import { Profile } from './screens/Profile';
import { Result } from './screens/Result';
import { Setup } from './screens/Setup';
import { Stats } from './screens/Stats';
import { X01Screen } from './screens/X01Screen';

type View =
  | { name: 'home'; tab?: Tab }
  | { name: 'setup'; mode: Mode; vsBot?: boolean }
  | { name: 'match' }
  | { name: 'result'; id: string; from?: Tab };

export function App() {
  const [prefs, setPrefs] = useState<Prefs>(storage.loadPrefs);
  const [current, setCurrent] = useState<Match | null>(storage.loadCurrent);
  const [history, setHistory] = useState<Match[]>(storage.loadHistory);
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
  const [pending, setPending] = useState<Match | null>(null);

  useEffect(() => {
    storage.savePrefs(prefs);
  }, [prefs]);
  useEffect(() => {
    storage.saveCurrent(current);
  }, [current]);
  useEffect(() => {
    storage.saveHistory(history);
  }, [history]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  const begin = useCallback(
    (m: Match) => {
      setCurrent(m);
      setView({ name: 'match' });
    },
    [setView],
  );

  /** Starting a new match while one is unfinished asks first. */
  const start = useCallback(
    (m: Match) => {
      if (current && hasProgress(current) && winnerOf(current) === null) setPending(m);
      else begin(m);
    },
    [current, begin],
  );

  /** Every change to the match at the board passes here, so history stays in step with undo. */
  const update = useCallback((m: Match) => {
    const won = winnerOf(m) !== null;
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

  const saveSetup = (mode: Mode, players: string[], config: X01Config | CricketConfig, bots: (number | null)[]) => {
    setPrefs((p) =>
      mode === 'x01'
        ? { ...p, players, bots, x01: config as X01Config }
        : { ...p, players, bots, cricket: config as CricketConfig },
    );
    start(createMatch(mode, players, config, bots));
  };

  let screen;
  if (view.name === 'setup') {
    screen = (
      <Setup mode={view.mode} vsBot={view.vsBot} prefs={prefs} onBack={() => setView({ name: 'home' })} onStart={saveSetup} />
    );
  } else if (view.name === 'match' && current) {
    screen =
      current.mode === 'x01' ? (
        <X01Screen match={current} settings={prefs.settings} onChange={update} onLeave={leaveMatch} />
      ) : (
        <CricketScreen match={current} settings={prefs.settings} onChange={update} onLeave={leaveMatch} />
      );
  } else if (view.name === 'result') {
    const m = history.find((x) => x.id === view.id);
    screen = m ? (
      <Result
        match={m}
        name={prefs.name}
        onHome={() => setView({ name: 'home', tab: view.from })}
        onRematch={() => start(rematch(m))}
      />
    ) : null;
  }

  const tab: Tab = view.name === 'home' ? (view.tab ?? 'start') : 'start';
  const goTab = (t: Tab) => setView({ name: 'home', tab: t });

  if (!screen && tab === 'stats') {
    screen = <Stats prefs={prefs} history={history} onOpen={(id) => setView({ name: 'result', id, from: 'stats' })} />;
  } else if (!screen && tab === 'profile') {
    screen = (
      <Profile
        prefs={prefs}
        matches={history.length}
        onName={(name) => setPrefs((p) => ({ ...p, name }))}
        onSettings={(settings) => setPrefs((p) => ({ ...p, settings }))}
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
      onQuickStart={() => start(createMatch('x01', prefs.players, prefs.x01, prefs.bots))}
      onResume={() => setView({ name: 'match' })}
      onStop={() => setCurrent(null)}
      onSetup={(mode) => setView({ name: 'setup', mode })}
      onVsBot={() => setView({ name: 'setup', mode: 'x01', vsBot: true })}
      onStats={() => goTab('stats')}
      onProfile={() => goTab('profile')}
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
              begin(pending);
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
