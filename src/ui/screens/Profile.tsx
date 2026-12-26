import { BUILD } from '../update';
import { useEffect, useRef, useState } from 'react';
import { isPossibleScore } from '../../game/checkout';
import { makeBackup, mergeHistory, parseBackup, saveFile, stamp, toCsv } from '../../store/backup';
import { usage } from '../../store/db';
import { shortDate } from '../../store/match';
import { BOT_LEVELS, rosterAt, tier } from '../../game/bot';
import { initials } from '../../store/me';
import { BotFace } from '../components/Art';
import type { Match, Prefs, Settings } from '../../store/storage';
import { Segmented, Sheet } from '../components/Controls';
import { Person, Share } from '../components/Icons';
import { shareApp } from '../device';

export function Profile(props: {
  prefs: Prefs;
  history: Match[];
  current: Match | null;
  onName: (name: string) => void;
  onSettings: (s: Settings) => void;
  onBackedUp: () => void;
  onBotNames: (names: Partial<Record<number, string>>) => void;
  onRestore: (history: Match[], prefs: Partial<Prefs> | null) => void;
  onWipe: () => void;
}) {
  const matches = props.history.length;
  const [openBots, setOpenBots] = useState(false);
  const [botNames, setBotNames] = useState(props.prefs.botNames);
  const [bytes, setBytes] = useState<number | null>(null);
  useEffect(() => {
    void usage().then(setBytes);
  }, [matches]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [restore, setRestore] = useState<{
    history: Match[];
    prefs: Partial<Prefs> | null;
    added: number;
    skipped: number;
  } | null>(null);

  const exportBackup = async () => {
    const json = JSON.stringify(makeBackup(props.prefs, props.history, props.current));
    const how = await saveFile(`${stamp('oche-backup')}.json`, 'application/json', json);
    if (how !== 'cancelled') props.onBackedUp();
    if (how !== 'cancelled')
      setNote({
        text: `Back-up ${how === 'shared' ? 'gedeeld' : 'gedownload'}: ${matches} ${matches === 1 ? 'wedstrijd' : 'wedstrijden'}.`,
      });
  };

  const [shareNote, setShareNote] = useState<string | null>(null);
  const share = async () => {
    const how = await shareApp();
    setShareNote(how === 'copied' ? 'Link gekopieerd.' : typeof how === 'object' ? how.url : null);
  };

  const exportCsv = async () => {
    const how = await saveFile(`${stamp('oche-wedstrijden')}.csv`, 'text/csv', toCsv(props.history, props.prefs.name));
    if (how !== 'cancelled') setNote({ text: `Spreadsheet ${how === 'shared' ? 'gedeeld' : 'gedownload'}.` });
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) {
      setNote({ text: parsed.error, bad: true });
      return;
    }
    const { added } = mergeHistory(props.history, parsed.history);
    setRestore({ history: parsed.history, prefs: parsed.prefs, added, skipped: parsed.skipped });
  };

  const [name, setName] = useState(props.prefs.name);
  const [confirm, setConfirm] = useState(false);
  const settings = props.prefs.settings;
  const [quick, setQuick] = useState(settings.quick.map(String));
  const [quickError, setQuickError] = useState<string | null>(null);

  /** A score key must be a real three-dart score of two or three digits, so it never clashes with the digit keys. */
  const saveQuick = (i: number) => {
    const n = parseInt(quick[i], 10);
    if (!Number.isInteger(n) || n < 10 || !isPossibleScore(n)) {
      setQuickError(
        n >= 10 && n <= 180 ? `${n} kan niet met drie pijlen.` : `${quick[i] || 'Leeg'} kan niet. Kies een score van 10 tot 180.`,
      );
      setQuick(settings.quick.map(String));
      return;
    }
    setQuickError(null);
    const next = [...settings.quick];
    next[i] = n;
    props.onSettings({ ...settings, quick: next });
  };

  return (
    <main className="screen screen--tabs">
      <header className="page-head">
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
        {!name.trim() && <p className="hint">Met je naam houd je je statistieken bij.</p>}

        <section className="card">
          <div className="card__head">
            <h2 className="card__title x">Instellingen</h2>
          </div>

          <div className="setting">
            <span className="setting__text">
              <span className="setting__title" id="quick-title">
                Snelknoppen bij X01
              </span>
              {/* An error takes the place of the hint, so nothing below it moves away from a finger. */}
              {quickError ? (
                <span className="setting__sub setting__sub--error" role="alert">
                  {quickError}
                </span>
              ) : (
                <span className="setting__sub">Kies de scores die je vaak gooit.</span>
              )}
            </span>
            <div className="quick-edit" role="group" aria-labelledby="quick-title">
              {quick.map((v, i) => (
                <input
                  key={i}
                  className="text-input x num quick-edit__input"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={3}
                  aria-label={`Snelknop ${i + 1}`}
                  value={v}
                  enterKeyHint="done"
                  onChange={(e) => setQuick(quick.map((q, j) => (j === i ? e.target.value.replace(/\D/g, '') : q)))}
                  onBlur={() => saveQuick(i)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                  }}
                />
              ))}
            </div>
          </div>

          <div className="setting">
            <span className="setting__text">
              <span className="setting__title">Tempo van de bot</span>
            </span>
            <Segmented<'calm' | 'quick'>
              label="Tempo van de bot"
              value={settings.botPace}
              options={[
                { value: 'calm', label: 'Rustig' },
                { value: 'quick', label: 'Snel' },
              ]}
              onChange={(v) => props.onSettings({ ...settings, botPace: v })}
            />
          </div>

          <div className="setting">
            <span className="setting__text">
              <span className="setting__title">Geluid</span>
            </span>
            <Segmented<'on' | 'off'>
              label="Geluid"
              value={settings.sound ? 'on' : 'off'}
              options={[
                { value: 'on', label: 'Aan' },
                { value: 'off', label: 'Uit' },
              ]}
              onChange={(v) => props.onSettings({ ...settings, sound: v === 'on' })}
            />
          </div>

          <div className="setting">
            <span className="setting__text">
              <span className="setting__title">Ingesproken score herhalen</span>
            </span>
            <Segmented<'on' | 'off'>
              label="Ingesproken score herhalen"
              value={settings.aloud ? 'on' : 'off'}
              options={[
                { value: 'on', label: 'Hardop' },
                { value: 'off', label: 'Stil' },
              ]}
              onChange={(v) => props.onSettings({ ...settings, aloud: v === 'on' })}
            />
          </div>
        </section>

        <section className="card">
          <div className="card__head">
            <h2 className="card__title x">Tegenstanders</h2>
            <button type="button" className="link-btn press" aria-expanded={openBots} onClick={() => setOpenBots((o) => !o)}>
              {openBots ? 'Klaar' : 'Namen aanpassen'}
            </button>
          </div>
          {openBots && (
            <ul className="botnames">
              {BOT_LEVELS.map((l) => (
                <li key={l.level} className="botnames__level">
                  <span className="botnames__head num">3-darts gem. {l.average}</span>
                  {rosterAt(l.level).map((p) => (
                    <span key={p.id} className="botnames__row">
                      <span className={`player__badge player__badge--bot tier-${tier(p.id)}`} aria-hidden>
                        <BotFace bot={p.id} size={22} />
                      </span>
                      <input
                        className="text-input botnames__input"
                        value={botNames[p.id] ?? ''}
                        placeholder={p.name}
                        maxLength={16}
                        aria-label={`Andere naam voor ${p.name}, 3-darts gemiddelde ${l.average}`}
                        enterKeyHint="done"
                        onChange={(e) => setBotNames({ ...botNames, [p.id]: e.target.value })}
                        onBlur={() => props.onBotNames(botNames)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                        }}
                      />
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card__head">
            <h2 className="card__title x">Je gegevens</h2>
          </div>
          <p className="hint" style={{ margin: 0 }}>
            Alles staat alleen op dit toestel. Maak af en toe een back-up.
          </p>
          <dl className="data-facts">
            <div>
              <dt>Wedstrijden</dt>
              <dd className="num">{matches}</dd>
            </div>
            {bytes !== null && (
              <div>
                <dt>Ruimte</dt>
                <dd className="num">
                  {bytes < 1_000_000
                    ? `${Math.max(1, Math.round(bytes / 1000))} kB`
                    : `${(bytes / 1_000_000).toFixed(1).replace('.', ',')} MB`}
                </dd>
              </div>
            )}
            <div>
              <dt>Back-up</dt>
              <dd>{props.prefs.lastBackup ? shortDate(props.prefs.lastBackup) : 'nog nooit'}</dd>
            </div>
          </dl>
          <div className="data-actions">
            <button type="button" className="btn btn--staal press" onClick={exportBackup}>
              Back-up maken
            </button>
            <button type="button" className="btn btn--staal press" onClick={() => fileInput.current?.click()}>
              Back-up terugzetten
            </button>
            <button type="button" className="btn btn--staal press" disabled={!matches} onClick={exportCsv}>
              Naar spreadsheet (CSV)
            </button>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {note && (
            <p className={note.bad ? 'setting__error' : 'hint'} role="status" style={{ margin: 0 }}>
              {note.text}
            </p>
          )}
          <button type="button" className="btn btn--danger press" onClick={() => setConfirm(true)}>
            Alle wedstrijden wissen
          </button>
        </section>

        <div className="share-app">
          <button type="button" className="btn btn--staal press" onClick={share}>
            <Share size={18} /> Deel de app
          </button>
          {shareNote && (
            <p className="hint" role="status">
              {shareNote}
            </p>
          )}
        </div>

        <p className="footnote">OCHE · Versie {BUILD}</p>
      </div>

      {restore && (
        <Sheet
          title={
            restore.added ? `${restore.added} ${restore.added === 1 ? 'wedstrijd' : 'wedstrijden'} terugzetten?` : 'Niets nieuws'
          }
          text={
            restore.added
              ? `De back-up heeft ${restore.history.length} ${restore.history.length === 1 ? 'wedstrijd' : 'wedstrijden'}; ${restore.added} ${restore.added === 1 ? 'staat' : 'staan'} hier nog niet. Die komen erbij, wat er al staat blijft.${restore.skipped ? ` ${restore.skipped} onleesbare sloegen we over.` : ''}`
              : 'Alle wedstrijden uit deze back-up staan al op dit toestel.'
          }
          onClose={() => setRestore(null)}
        >
          {restore.added > 0 && (
            <button
              type="button"
              className="btn btn--volt press"
              onClick={() => {
                props.onRestore(restore.history, restore.prefs);
                setNote({ text: `${restore.added} ${restore.added === 1 ? 'wedstrijd' : 'wedstrijden'} teruggezet.` });
                setRestore(null);
              }}
            >
              Terugzetten
            </button>
          )}
          <button type="button" className="btn press" onClick={() => setRestore(null)}>
            {restore.added ? 'Annuleren' : 'Sluiten'}
          </button>
        </Sheet>
      )}

      {confirm && (
        <Sheet
          title="Alles wissen?"
          text="Je uitslagen en cijfers verdwijnen van dit toestel. Dat kun je niet terugdraaien, tenzij je een back-up hebt."
          onClose={() => setConfirm(false)}
        >
          <button type="button" className="btn btn--staal press" onClick={() => setConfirm(false)}>
            Annuleren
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
