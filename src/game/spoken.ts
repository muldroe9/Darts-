/**
 * What a player says after a visit, as a score. A total ("honderd veertig") or dart by dart ("triple twintig,
 * twintig, vijf"), and the few words that work the scoreboard. Anything that does not fit entirely counts as
 * not said: a wrong score is worse than saying it once more.
 */

/** `darts` holds the value of each when they were said one by one. */
export type Heard =
  | { kind: 'score'; score: number; darts: number[] | null }
  | { kind: 'bust' }
  | { kind: 'undo' }
  | { kind: 'ok' };

const SMALL = [
  'nul',
  'een',
  'twee',
  'drie',
  'vier',
  'vijf',
  'zes',
  'zeven',
  'acht',
  'negen',
  'tien',
  'elf',
  'twaalf',
  'dertien',
  'veertien',
  'vijftien',
  'zestien',
  'zeventien',
  'achttien',
  'negentien',
];
const TENS = ['', '', 'twintig', 'dertig', 'veertig', 'vijftig', 'zestig', 'zeventig', 'tachtig', 'negentig'];

const TIMES: Record<string, 2 | 3> = {
  dubbel: 2,
  dubbele: 2,
  double: 2,
  triple: 3,
  tripel: 3,
  trippel: 3,
  driedubbel: 3,
};
const BULL = new Set(['bull', 'bullseye', 'roos']);
const MISS = new Set(['mis', 'niks', 'niets', 'nul']);
const BUST = new Set(['bust', 'kapot', 'dood']);
const UNDO = new Set(['herstel', 'terug', 'fout']);
const OK = new Set(['oké', 'ok', 'opslaan', 'klaar', 'ja']);

/** Accents and spelling differ per source: "één" and "een", "tweeënveertig" and "tweeenveertig". */
const plain = (w: string) =>
  w
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '');

const same = (set: Set<string>, w: string) => [...set].some((x) => plain(x) === w);

/** 0 to 99 as one word. */
export function numberWord(n: number): string {
  if (n < 20) return SMALL[n];
  const [ten, one] = [Math.floor(n / 10), n % 10];
  if (!one) return TENS[ten];
  return `${SMALL[one]}${one === 2 || one === 3 ? 'ën' : 'en'}${TENS[ten]}`;
}

const VALUE = new Map<string, number>();
for (let n = 0; n < 100; n++) {
  VALUE.set(plain(numberWord(n)), n);
  VALUE.set(`honderd${n ? plain(numberWord(n)) : ''}`, 100 + n);
}

/** One number from the words at `i`, however it was split: "honderd veertig", "vijf en veertig". */
function numberAt(words: string[], i: number): { value: number; next: number } | null {
  const v = VALUE.get(words[i]);
  if (v === undefined) return null;
  if (v === 1 && words[i + 1] === 'honderd') return numberAt(words, i + 1);
  if (v === 100) {
    const k = words[i + 1] === 'en' ? i + 2 : i + 1;
    const rest = numberAt(words, k);
    if (rest && rest.value > 0 && rest.value < 100) return { value: 100 + rest.value, next: rest.next };
  }
  if (v > 0 && v < 10 && words[i + 1] === 'en') {
    const ten = VALUE.get(words[i + 2] ?? '');
    if (ten !== undefined && ten >= 20 && ten < 100 && ten % 10 === 0) return { value: ten + v, next: i + 3 };
  }
  return { value: v, next: i + 1 };
}

const isBed = (n: number) => (n >= 0 && n <= 20) || n === 25 || n === 50;

/** `going` when darts of this visit were named before: a loose "twintig" is then the next dart, not a total. */
export function parseSpoken(text: string, going = false): Heard | null {
  const words = text.split(/\s+/).map(plain).filter(Boolean);
  if (!words.length) return null;
  if (words.length === 1) {
    if (same(BUST, words[0])) return { kind: 'bust' };
    if (same(UNDO, words[0])) return { kind: 'undo' };
    if (same(OK, words[0])) return { kind: 'ok' };
  }

  // The darts as said. `bare` is a number without a word before it: on its own that is a total.
  const darts: { value: number; bare: boolean }[] = [];
  let i = 0;
  while (i < words.length) {
    const w = words[i];
    const times = TIMES[w];
    if (times) {
      const bull = words[i + 1] !== undefined && same(BULL, words[i + 1]);
      const n = bull ? { value: 25, next: i + 2 } : numberAt(words, i + 1);
      if (!n || !(n.value >= 1 && (n.value <= 20 || (n.value === 25 && times === 2)))) return null;
      darts.push({ value: n.value * times, bare: false });
      i = n.next;
    } else if (same(BULL, w)) {
      darts.push({ value: 50, bare: false });
      i++;
    } else if (same(MISS, w)) {
      darts.push({ value: 0, bare: false });
      i++;
    } else {
      const n = numberAt(words, i);
      if (!n) return null;
      darts.push({ value: n.value, bare: true });
      i = n.next;
    }
  }

  if (darts.length === 1 && (darts[0].bare || darts[0].value === 0) && !(going && isBed(darts[0].value))) {
    const score = darts[0].value;
    return score <= 180 ? { kind: 'score', score, darts: null } : null;
  }
  // Two loose numbers are a visit half said, or half heard.
  if (!going && darts.length === 2 && darts.every((d) => d.bare)) return null;
  if (darts.length > 3 || darts.some((d) => d.bare && !isBed(d.value))) return null;
  return { kind: 'score', score: darts.reduce((sum, d) => sum + d.value, 0), darts: darts.map((d) => d.value) };
}

/** What an utterance means for the visit: a score to count at once, darts to add to, or a word for the board. */
export type Said =
  /** `darts` is how many were named, null for a total. */
  | { kind: 'score'; score: number; darts: number | null }
  /** The visit is not whole yet: the darts named so far. */
  | { kind: 'more'; named: number[] }
  | { kind: 'bust' }
  | { kind: 'undo' }
  | { kind: 'ok' };

/**
 * Nothing has to be confirmed: a total counts at once, and darts said one by one count with the third, or with
 * the one that ends the leg or goes past it. `toGo` is what is left of the leg, null in a game without a finish.
 */
export function hear(text: string, named: number[], toGo: number | null): Said | null {
  const h = parseSpoken(text, named.length > 0);
  if (!h) return null;
  if (h.kind === 'undo' && named.length) return { kind: 'more', named: [] };
  if (h.kind === 'ok' && named.length) return { kind: 'score', score: named.reduce((a, b) => a + b, 0), darts: null };
  if (h.kind !== 'score') return h;
  if (h.darts === null) return { kind: 'score', score: h.score, darts: null };
  const all = [...named, ...h.darts];
  // More than fits: said over again from the start.
  const visit = all.length > 3 ? h.darts : all;
  const score = visit.reduce((a, b) => a + b, 0);
  if (visit.length === 3 || (toGo !== null && score >= toGo)) return { kind: 'score', score, darts: visit.length };
  return { kind: 'more', named: visit };
}

/** Not known to the model, or a second spelling: two that sound the same make the recognizer doubt both. */
const LEFT_OUT = new Set(['bullseye', 'ok']);

/** What the recognizer listens for, in words the Dutch model knows (public/speech). */
export function spokenPhrases(): string[] {
  const out = new Set<string>();
  const small = Array.from({ length: 100 }, (_, n) => (n === 1 ? 'één' : numberWord(n)));
  for (const w of small) out.add(w);
  for (let n = 100; n <= 180; n++) out.add(n === 100 ? 'honderd' : `honderd ${small[n - 100]}`);
  for (const t of ['dubbel', 'triple', 'trippel']) for (let n = 1; n <= 20; n++) out.add(`${t} ${small[n]}`);
  for (const set of [BULL, MISS, BUST, UNDO, OK]) for (const w of set) if (!LEFT_OUT.has(w)) out.add(w);
  // Talk around the board: the more of this, the less a stray word is taken for a score.
  const talk = ['[unk]', '[unk] [unk] [unk]'].flatMap((p) => Array<string>(20).fill(p));
  return [...out, ...talk];
}
