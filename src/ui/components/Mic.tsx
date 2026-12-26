import { useCallback, useState, type ReactNode } from 'react';
import { parseSpoken, type Heard } from '../../game/spoken';
import { speechReady, speechSupported, useSpeech } from '../speech';
import { Sheet } from './Controls';
import { Microphone } from './Icons';

/**
 * The microphone in the entry row: the key itself, the first-time explanation, and what is being said right
 * now so it can be shown where a typed score stands.
 */
export function useMic(opts: { deaf: boolean; onHeard: (h: Heard, sure: boolean) => void; onProblem: (text: string) => void }): {
  key: ReactNode;
  sheet: ReactNode;
  /** The score as heard so far. */
  hearing: number | null;
  /** Takes the place of the name while the speech is being fetched. */
  loading: string | null;
} {
  const speech = useSpeech(opts);
  const [intro, setIntro] = useState(false);
  const closeIntro = useCallback(() => setIntro(false), []);
  if (!speechSupported()) return { key: null, sheet: null, hearing: null, loading: null };

  const { state, progress } = speech;
  const now = speech.busy ? parseSpoken(speech.busy) : null;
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
    hearing: now?.kind === 'score' ? now.score : null,
    loading:
      state !== 'loading'
        ? null
        : progress !== null && progress < 1
          ? `Spraak ophalen ${Math.round(progress * 100)}%`
          : 'Spraak laden…',
  };
}
