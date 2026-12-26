import { useCallback, useRef, useState, type ReactNode } from 'react';
import { hear, parseSpoken, type Said } from '../../game/spoken';
import { speechReady, speechSupported, useSpeech } from '../speech';
import { talk } from '../voice';
import { Sheet } from './Controls';
import { Microphone } from './Icons';

/** Below this the recognizer was guessing: better said once more than a wrong score. */
const HEARD = 0.5;
/** "Herstel" and "bust" change more than a score does, so chatter must not set them off. */
const SURE = 0.8;

/**
 * The microphone in the entry row: the key itself, the first-time explanation, and what is being said right
 * now so it can be shown where a typed score stands. A score that was heard counts at once.
 */
export function useMic(opts: {
  deaf: boolean;
  /** Changes with every visit: darts named belong to one visit only. */
  visit: number;
  /** What is left of the leg, null in a game without a finish. */
  toGo: number | null;
  /** Does what was said, and gives back what to say in return: the score that went in, for one. */
  onSaid: (s: Exclude<Said, { kind: 'more' }>) => string | null;
  /** Read back out loud. */
  aloud: boolean;
  onProblem: (text: string) => void;
}): {
  key: ReactNode;
  sheet: ReactNode;
  /** The score as heard so far. */
  hearing: number | null;
  /** The sum of the darts named so far in a visit that is not whole yet. */
  named: number | null;
  /** Takes the place of the name: speech being fetched, or how many darts are still to be said. */
  label: string | null;
  /** Forget the darts named: the player types instead. */
  clear: () => void;
} {
  const [darts, setDarts] = useState<{ visit: number; named: number[] }>({ visit: opts.visit, named: [] });
  const now = useRef(darts);
  const keep = (named: number[]) => {
    now.current = { visit: opts.visit, named };
    setDarts(now.current);
  };
  const namedOf = (d: typeof darts) => (d.visit === opts.visit ? d.named : []);
  const speech = useSpeech({
    deaf: opts.deaf,
    onProblem: opts.onProblem,
    onHeard: (text, conf) => {
      const said = hear(text, namedOf(now.current), opts.toGo);
      if (!said) return;
      if (conf < (said.kind === 'undo' || said.kind === 'bust' ? SURE : HEARD)) {
        if (said.kind === 'score' || said.kind === 'more') {
          opts.onProblem('Niet goed verstaan. Zeg het nog eens.');
          if (opts.aloud) talk('Nog een keer');
        }
        return;
      }
      if (said.kind === 'more') return keep(said.named);
      keep([]);
      const reply = opts.onSaid(said);
      if (reply && opts.aloud) talk(reply);
    },
  });
  const [intro, setIntro] = useState(false);
  const closeIntro = useCallback(() => setIntro(false), []);
  const clear = () => {
    if (now.current.named.length) keep([]);
  };
  if (!speechSupported()) return { key: null, sheet: null, hearing: null, named: null, label: null, clear };

  const named = namedOf(darts);
  const sum = named.length ? named.reduce((a, b) => a + b, 0) : null;
  const { state, progress } = speech;
  const busy = speech.busy ? parseSpoken(speech.busy, named.length > 0) : null;
  const heard = busy?.kind === 'score' ? busy.score + (busy.darts ? (sum ?? 0) : 0) : null;
  const tap = () => {
    if (state !== 'off') speech.stop();
    else if (speechReady()) void speech.start();
    else setIntro(true);
  };
  return {
    key: (
      <button
        type="button"
        className={`entry__mic press entry__mic--${state}`}
        aria-label={state === 'off' ? 'Score inspreken' : 'Microfoon uit'}
        aria-pressed={state === 'on'}
        onClick={tap}
      >
        <Microphone />
      </button>
    ),
    sheet: intro && (
      <Sheet
        title="Zeg je score"
        text="Bijvoorbeeld “honderd veertig”, of per pijl: “triple twintig, twintig, vijf”. Met “herstel” haal je de laatste beurt terug."
        onClose={closeIntro}
      >
        <p className="sheet__text">De eerste keer wordt er 28 MB opgehaald. Wat je zegt blijft op dit toestel.</p>
        <button
          type="button"
          className="btn btn--volt press"
          onClick={() => {
            setIntro(false);
            void speech.start();
          }}
        >
          Microfoon aan
        </button>
      </Sheet>
    ),
    hearing: heard ?? sum,
    named: sum,
    label:
      state === 'loading'
        ? progress !== null && progress < 1
          ? `Spraak ophalen ${Math.round(progress * 100)}%`
          : 'Spraak laden…'
        : named.length
          ? `Nog ${3 - named.length === 1 ? '1 pijl' : '2 pijlen'}`
          : null,
    clear,
  };
}
