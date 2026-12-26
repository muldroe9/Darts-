import cricket from '../../art/cricket.webp';
import party from '../../art/party.webp';
import training from '../../art/training.webp';
import x01 from '../../art/x01.webp';

const PHOTOS = { x01, cricket, training, party };

/** Our own board with the darts that go with the game, made by scripts/board.py. Decorative; the left side is kept dark for text. */
export function Photo({ of }: { of: keyof typeof PHOTOS }) {
  return <img key={of} className={`photo photo--${of}`} src={PHOTOS[of]} width={1074} height={630} alt="" draggable={false} />;
}
