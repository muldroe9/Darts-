import type { Rng } from './board';
import type { Target } from './cricket';

/** What is going on when a bot steps up, for the characters that react to it. */
export interface Moment {
  /** 0-based leg over the whole match. */
  leg: number;
  /** 0-based visit of this bot within the leg. */
  visit: number;
  /** Somebody else is on a finish. */
  danger: boolean;
  /** Somebody else is closer to winning the leg, or nobody is. */
  behind: boolean;
  ahead: boolean;
  /** What the player before the bot just scored in this leg. */
  foe: number | null;
  /** The last leg went to somebody else. */
  lostLast: boolean;
  /** This leg decides the match. */
  decider: boolean;
}

/**
 * How a bot really throws, when it differs from the textbook. The numbers are factors on its throwing error:
 * below 1 is better than usual, above 1 is worse.
 */
export interface BotStyle {
  /** Where to score when no finish is on, instead of the usual 'T20'. */
  score?: string | ((m: Moment) => string);
  /** The double to finish on whenever the darts in hand allow it: 'D16'. */
  double?: string;
  /** Cricket numbers in the order they get closed. */
  cricket?: Target[] | ((m: Moment) => Target[]);
  /** Per dart of the visit: first, second, third. */
  darts?: [number, number, number];
  /** On the way to a double, with a finish on. */
  finish?: number;
  /** At the finishing double itself. */
  atDouble?: number;
  /** For the whole visit, by what is going on or by chance. */
  mood?: (m: Moment, rng: Rng) => number;
  /** Never throws the safe dart that sets up a double. */
  risky?: boolean;
  /** Has no good or bad days. */
  steady?: boolean;
  /** Factor on the time between darts. */
  tempo?: number;
}

export interface Persona {
  /** Stored in matches. 1 to 10 are the first opponents, one per level; never reuse or renumber. */
  id: number;
  level: number;
  /** The name on the scoreboard, at most 16 characters. */
  name: string;
  /** With a stage name, when it has one. */
  full?: string;
  /** Who they are, in one line. */
  line: string;
  /** Said after their own 180 and after winning the match. Only for the made-up players: real players get no invented words. */
  on180?: string;
  onWin?: string;
  /** The last four levels are real top players. */
  top?: boolean;
  style?: BotStyle;
  /**
   * Throwing error in mm when the style moves the average: set so the 501 average (and the Cricket marks)
   * still land on the level. Measured by simulation, see bot.test.ts.
   */
  sigma?: number;
  cricketSigma?: number;
}

const between = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * The opponents, five club players on each of the first six levels, then real top players (the owner's
 * choice, for their own use). A club player's name says how they throw. The real players say nothing and get
 * no invented weak spots.
 */
export const PERSONAS: Persona[] = [
  /* ---------- 20 ---------- */
  {
    id: 1,
    level: 1,
    name: 'Mr. 26',
    line: 'Gooit zo vaak 20, 1 en 5 dat iedereen hem Mr. 26 noemt.',
    on180: 'Dat is géén 26!',
    onWin: 'Zie je, 26 is ook gewoon punten.',
    style: { atDouble: 1.6 },
    sigma: 35.6,
  },
  {
    id: 11,
    level: 1,
    name: 'Kamikaze Maarten',
    line: 'Gooit nooit een veilige pijl. Vaak kapot, soms ineens uit.',
    on180: 'Ik keek niet eens!',
    onWin: 'Wie niet waagt!',
    style: { risky: true },
    sigma: 45.1,
  },
  {
    id: 12,
    level: 1,
    name: 'Lucky Bas',
    line: 'Beurt na beurt niks, en dan ineens honderd.',
    on180: 'Puur talent, toch?',
    onWin: 'Geluk moet je afdwingen.',
    style: { mood: (_, rng) => (rng() < 0.16 ? 0.35 : 1.15) },
    sigma: 60.2,
    cricketSigma: 44.9,
  },
  {
    id: 13,
    level: 1,
    name: 'Eén pijl Eefje',
    line: 'De eerste pijl zit. Daarna vindt ze het wel best.',
    on180: 'Alle drie? Per ongeluk.',
    onWin: 'Eén goeie is genoeg.',
    style: { darts: [0.45, 1.2, 1.2] },
    sigma: 67,
    cricketSigma: 48.6,
  },
  {
    id: 14,
    level: 1,
    name: 'Opa Arie',
    line: 'Scoort niet veel meer, maar die dubbel zit er na vijftig jaar gewoon in.',
    on180: 'Net als vroeger.',
    onWin: 'Ervaring, jongen.',
    style: { atDouble: 0.55 },
    sigma: 65.8,
  },

  /* ---------- 30 ---------- */
  {
    id: 2,
    level: 2,
    name: 'Double Trouble',
    line: 'Staat zo op een finish, en dan begint het gedoe: dubbel mis, dubbel mis, dubbel mis.',
    on180: 'Nu nog een dubbel.',
    onWin: 'Eindelijk die dubbel!',
    style: { atDouble: 2 },
    sigma: 22,
  },
  {
    id: 15,
    level: 2,
    name: 'Linkse Lien',
    line: 'Mikt op de linkerkant: 16, 8 en 11. Weinig uitschieters, weinig missers.',
    on180: 'Verkeerde kant, maar goed.',
    onWin: 'Links is het veiligst.',
    style: { score: 'T8', cricket: [16, 19, 17, 15, 18, 20, 25] },
    sigma: 31.8,
  },
  {
    id: 16,
    level: 2,
    name: 'Derde pijl Dirk',
    line: 'Twee matige pijlen, en dan is de derde bijna altijd raak.',
    on180: 'Vandaag waren ze alle drie de derde.',
    onWin: 'De laatste telt.',
    style: { darts: [1.3, 1.3, 0.45] },
    sigma: 38.7,
    cricketSigma: 34.9,
  },
  {
    id: 17,
    level: 2,
    name: 'Biertje Barry',
    line: 'Neemt elke leg een biertje. Dat zie je steeds beter aan zijn pijlen.',
    on180: 'Daar drink ik op!',
    onWin: 'Proost!',
    style: { mood: (m) => between(0.75 + 0.15 * m.leg, 0.75, 1.5) },
    cricketSigma: 29,
  },
  {
    id: 18,
    level: 2,
    name: 'Tops Tina',
    line: 'Wil maar op één dubbel uit: dubbel 20.',
    on180: 'Nu tops.',
    onWin: 'Tops, natuurlijk.',
    style: { double: 'D20', atDouble: 0.75 },
    sigma: 36.1,
  },

  /* ---------- 40 ---------- */
  {
    id: 3,
    level: 3,
    name: 'Negentien Nico',
    line: 'Gooit op de 19, want de 20 wil bij hem toch nooit.',
    on180: 'Op de 20 nog wel!',
    onWin: 'Ik zei het toch: de 19.',
    style: { score: 'T19', cricket: [19, 20, 18, 17, 16, 15, 25] },
    sigma: 24,
  },
  {
    id: 19,
    level: 3,
    name: 'Jojo',
    line: 'De ene beurt honderd, de volgende elf.',
    on180: 'En nu weer elf.',
    onWin: 'Omhoog geëindigd!',
    style: { mood: (_, rng) => (rng() < 0.5 ? 0.5 : 1.75) },
    sigma: 30.5,
    cricketSigma: 24.7,
  },
  {
    id: 20,
    level: 3,
    name: 'Stille Willem',
    line: 'Scoort weinig, zegt niks, en mist bijna nooit een dubbel.',
    on180: '…',
    onWin: 'Zo.',
    style: { atDouble: 0.4 },
    sigma: 27.9,
  },
  {
    id: 21,
    level: 3,
    name: 'Inhaal Ingrid',
    line: 'Wordt pas wakker als ze achter staat.',
    on180: 'Ik kom eraan!',
    onWin: 'Achterstand? Welke achterstand?',
    style: { mood: (m) => (m.behind ? 0.75 : 1.4) },
    sigma: 23.7,
  },
  {
    id: 22,
    level: 3,
    name: 'Slome Sjaak',
    line: 'Staat hij voor, dan neemt hij gas terug.',
    on180: 'Zo, even zitten.',
    onWin: 'Rustig aan is ook winnen.',
    style: { mood: (m) => (m.ahead ? 1.5 : 0.8), tempo: 1.35 },
  },

  /* ---------- 50 ---------- */
  {
    id: 4,
    level: 4,
    name: 'Carla',
    full: 'Competitie Carla',
    line: 'Speelt elke vrijdag competitie en heeft nooit een slechte dag. Ook nooit een goede.',
    on180: 'Die gaat op het krijtbord.',
    onWin: 'Punt voor het team.',
    style: { steady: true },
  },
  {
    id: 23,
    level: 4,
    name: 'Bull Bennie',
    line: 'Scoort op de bull. De 20 is voor de rest.',
    on180: 'Waar is de bull gebleven?',
    onWin: 'Recht in het midden.',
    style: { score: 'BULL', cricket: [25, 20, 19, 18, 17, 16, 15] },
    sigma: 16.4,
    cricketSigma: 13.3,
  },
  {
    id: 24,
    level: 4,
    name: 'Diesel Dennis',
    line: 'Begint slap en wordt elke leg beter.',
    on180: 'Hij is warm!',
    onWin: 'Ik begon net lekker te lopen.',
    style: { mood: (m) => between(1.35 - 0.15 * m.leg, 0.7, 1.35) },
    sigma: 16.7,
    cricketSigma: 13.3,
  },
  {
    id: 25,
    level: 4,
    name: 'Wissel Wim',
    line: 'Kan niet kiezen: de ene beurt op de 20, dan de 19, dan de 18.',
    on180: 'Dan nu de 19.',
    onWin: 'Afwisseling, dat is het.',
    style: {
      score: (m) => ['T20', 'T19', 'T18'][m.visit % 3],
      cricket: (m) =>
        (
          [
            [20, 19, 18, 17, 16, 15, 25],
            [19, 18, 20, 17, 16, 15, 25],
            [18, 20, 19, 17, 16, 15, 25],
          ] as Target[][]
        )[m.visit % 3],
    },
    sigma: 17.7,
  },
  {
    id: 26,
    level: 4,
    name: 'Haastige Harm',
    line: 'Eerste pijl strak, de andere twee raffelt hij af.',
    on180: 'Klaar. Volgende!',
    onWin: 'Kan ik gaan?',
    style: { darts: [0.65, 1.05, 1.45], tempo: 0.6 },
    sigma: 19.1,
  },

  /* ---------- 60 ---------- */
  {
    id: 5,
    level: 5,
    name: 'Tonnie',
    full: 'Tonnie Honderd',
    line: 'Gooit geregeld een ton, honderd of meer in één beurt. Zijn dubbels zijn minder.',
    on180: 'Dat is er bijna twee!',
    onWin: 'Rondje van mij.',
    style: { atDouble: 1.6 },
    sigma: 13.6,
  },
  {
    id: 27,
    level: 5,
    name: 'Bibber Bert',
    line: 'Sterk, tot jij op een finish staat. Dan gaat hij trillen.',
    on180: 'Nu niet zenuwachtig worden.',
    onWin: 'Ik heb het gehaald!',
    style: { mood: (m) => (m.danger ? 1.6 : 0.9) },
    sigma: 13.9,
  },
  {
    id: 28,
    level: 5,
    name: 'Sprint Sandra',
    line: 'Vliegt uit de startblokken en zakt daarna terug.',
    on180: 'En weg ben ik!',
    onWin: 'Snel klaar, zie je?',
    style: { mood: (m) => (m.visit < 3 ? 0.62 : 1.3) },
    sigma: 15,
    cricketSigma: 13.9,
  },
  {
    id: 29,
    level: 5,
    name: 'Na-aper Noud',
    line: 'Gooi jij hoog, dan gooit hij ook hoog. Gooi jij niks, dan hij ook niet.',
    on180: 'Jij begon!',
    onWin: 'Van jou geleerd.',
    style: { mood: (m) => (m.foe === null ? 1 : m.foe >= 80 ? 0.6 : m.foe < 45 ? 1.45 : 1) },
    sigma: 15.2,
  },
  {
    id: 30,
    level: 5,
    name: 'Laatste leg Leo',
    line: 'Doet pas echt zijn best als de laatste leg moet beslissen.',
    on180: 'Bewaar ik meestal voor later.',
    onWin: 'Op het juiste moment.',
    style: { mood: (m) => (m.decider ? 0.55 : 1) },
    sigma: 15.1,
    cricketSigma: 14.4,
  },

  /* ---------- 70 ---------- */
  {
    id: 6,
    level: 6,
    name: 'Daan Zestien',
    full: 'Daan “Dubbel 16”',
    line: 'Speelt het liefst uit op dubbel 16: mis je, dan blijft 8, 4, 2 of 1 over.',
    on180: 'Nu nog naar de 32.',
    onWin: 'Via de 16, zoals altijd.',
    style: { double: 'D16' },
    sigma: 12,
  },
  {
    id: 31,
    level: 6,
    name: 'Koele Kim',
    line: 'Hoe spannender, hoe beter: sta jij op een finish, dan gooit ze strakker.',
    on180: 'Mooi.',
    onWin: 'Ik had geen haast.',
    style: { mood: (m) => (m.danger ? 0.65 : 1.15) },
    sigma: 12.6,
  },
  {
    id: 32,
    level: 6,
    name: 'Finish Frank',
    line: 'Scoort minder, maar gooit hoge finishes zo uit.',
    on180: 'Liever een 170.',
    onWin: 'Honderd plus, mijn favoriet.',
    style: { finish: 0.6, atDouble: 0.7 },
    sigma: 13,
  },
  {
    id: 33,
    level: 6,
    name: 'Wraak Wendy',
    line: 'Verliest ze een leg, dan krijg je hem in de volgende terug.',
    on180: 'Die was voor net.',
    onWin: 'Nu staan we quitte.',
    style: { mood: (m) => (m.lostLast ? 0.72 : 1.15) },
  },
  {
    id: 34,
    level: 6,
    name: 'Showman Sjonnie',
    line: 'Gooit het liefst uit op de bull, want dat staat mooi.',
    on180: 'Dank u, dank u!',
    onWin: 'Applaus mag.',
    style: { double: 'BULL', finish: 0.85, atDouble: 0.85 },
  },

  /* ---------- 80 ---------- */
  {
    id: 7,
    level: 7,
    name: 'Van Barneveld',
    full: 'Raymond “Barney” van Barneveld',
    line: 'Vijfvoudig wereldkampioen. Zette darts in Nederland op de kaart.',
    top: true,
  },
  {
    id: 35,
    level: 7,
    name: 'Jelle Klaasen',
    full: 'Jelle “The Cobra” Klaasen',
    line: 'Werd in 2006 op zijn 21e wereldkampioen op Lakeside, in de finale tegen Barney.',
    top: true,
  },
  {
    id: 36,
    level: 7,
    name: 'Co Stompé',
    full: 'Co “The Matchstick” Stompé',
    line: 'Was trambestuurder in Amsterdam en won in 2010 de World Cup.',
    top: true,
  },
  {
    id: 37,
    level: 7,
    name: 'Van der Voort',
    full: 'Vincent “The Dutch Destroyer” van der Voort',
    line: 'Gooit razendsnel. Ook hier.',
    top: true,
    style: { tempo: 0.55 },
  },

  /* ---------- 90 ---------- */
  {
    id: 8,
    level: 8,
    name: 'Van Gerwen',
    full: 'Michael “Mighty Mike” van Gerwen',
    line: 'Drievoudig wereldkampioen bij de PDC.',
    top: true,
  },
  {
    id: 38,
    level: 8,
    name: 'Gary Anderson',
    full: 'Gary “The Flying Scotsman” Anderson',
    line: 'Tweevoudig wereldkampioen bij de PDC.',
    top: true,
  },
  {
    id: 39,
    level: 8,
    name: 'Peter Wright',
    full: 'Peter “Snakebite” Wright',
    line: 'Wereldkampioen in 2020 en 2022.',
    top: true,
  },
  {
    id: 40,
    level: 8,
    name: 'Gerwyn Price',
    full: 'Gerwyn “The Iceman” Price',
    line: 'Oud-rugbyer uit Wales. Wereldkampioen in 2021.',
    top: true,
  },
  {
    id: 41,
    level: 8,
    name: 'Gian van Veen',
    full: 'Gian “The Giant” van Veen',
    line: 'Won in 2025 het EK, met 11-10 in de finale tegen Luke Humphries.',
    top: true,
  },

  /* ---------- 100 ---------- */
  {
    id: 9,
    level: 9,
    name: 'Luke Littler',
    full: 'Luke “The Nuke” Littler',
    line: 'Werd in 2025 op zijn zeventiende wereldkampioen.',
    top: true,
  },
  {
    id: 42,
    level: 9,
    name: 'Luke Humphries',
    full: 'Luke “Cool Hand” Humphries',
    line: 'Wereldkampioen in 2024.',
    top: true,
  },

  /* ---------- 110 ---------- */
  {
    id: 10,
    level: 10,
    name: 'Phil Taylor',
    full: 'Phil “The Power” Taylor',
    line: 'Zestien keer wereldkampioen. Sterker wordt het niet.',
    top: true,
  },
];
