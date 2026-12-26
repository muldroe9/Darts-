import bobs from '../../art/bobs.webp';
import bot from '../../art/bot.webp';
import c121 from '../../art/c121.webp';
import clock from '../../art/clock.webp';
import cricket from '../../art/cricket.webp';
import cup from '../../art/cup.webp';
import killer from '../../art/killer.webp';
import party from '../../art/party.webp';
import samen from '../../art/samen.webp';
import scoren from '../../art/scoren.webp';
import shanghai from '../../art/shanghai.webp';
import training from '../../art/training.webp';
import x01 from '../../art/x01.webp';

const PHOTOS = { x01, cricket, training, party };

/** Our own board with the darts that go with the game, made by scripts/board.py. Decorative; the left side is kept dark for text. */
export function Photo({ of }: { of: keyof typeof PHOTOS }) {
  return <img key={of} className={`photo photo--${of}`} src={PHOTOS[of]} width={1074} height={630} alt="" draggable={false} />;
}

const CARDS = { samen, bot, cup, clock, bobs, c121, scoren, shanghai, killer };

/** The picture on a card of the home screen, fading out under the title at its foot. Decorative too. */
export function CardPhoto({ of }: { of: keyof typeof CARDS }) {
  return <img className="shot" src={CARDS[of]} alt="" draggable={false} />;
}
