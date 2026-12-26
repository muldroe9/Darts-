import bot from '../../art/bot.webp';
import cricket from '../../art/cricket.webp';
import cup from '../../art/cup.webp';
import darts from '../../art/darts.webp';
import foe from '../../art/foe.webp';
import party from '../../art/party.webp';
import samen from '../../art/samen.webp';
import training from '../../art/training.webp';
import win from '../../art/win.webp';
import x01 from '../../art/x01.webp';

const PHOTOS = { x01, cricket, training, party };

/** Our own board with the darts that go with the game, made by scripts/board.py. Decorative; the left side is kept dark for text. */
export function Photo({ of }: { of: keyof typeof PHOTOS }) {
  return <img key={of} className={`photo photo--${of}`} src={PHOTOS[of]} width={1074} height={630} alt="" draggable={false} />;
}

const CARDS = { samen, bot, cup, darts };

export type Shot = keyof typeof CARDS;

/** The picture on a card of the home screen, fading out under the title at its foot. Decorative too. */
export function CardPhoto({ of }: { of: Shot }) {
  return <img className={`shot shot--${of}`} src={CARDS[of]} alt="" draggable={false} />;
}

/** The head of a screen where a game is set up: its name, with the picture of the card that led here if it had one. */
export function Hero({ of, title }: { of?: Shot; title: string }) {
  return (
    <div className="lead">
      {of && <img className={`lead__shot lead__shot--${of}`} src={CARDS[of]} alt="" draggable={false} />}
      <h1 className="lead__title x">{title}</h1>
    </div>
  );
}

/** The cup itself: bronze, silver and gold for the bigger tournaments. */
export function CupPhoto({ rank, className = '' }: { rank: 1 | 2 | 3 | 4; className?: string }) {
  return <img className={`trophy trophy--${rank} ${className}`} src={cup} alt="" draggable={false} />;
}

/** The cup of a tournament that was won, large, with the light going over it. */
export function CupWon({ rank }: { rank: 1 | 2 | 3 | 4 }) {
  return (
    <span className={`cupwon trophy--${rank}`}>
      <img src={win} alt="" draggable={false} />
    </span>
  );
}

/** The robot with an empty screen, for the face of an opponent. */
export function Robot() {
  return <img className="robot__body" src={foe} alt="" draggable={false} />;
}

/** Two cups share a size, eight in four steps; the one with friends is in the middle. */
export const rankOf = (cup: number | null): 1 | 2 | 3 | 4 => (cup === null ? 2 : ((Math.floor(cup / 2) + 1) as 1 | 2 | 3 | 4));
