import './styles/fonts.css';
import './styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';

// iOS only shows :active press states when a touch listener exists.
document.addEventListener('touchstart', () => {}, { passive: true });

// The page runs on under the clock of the phone; from there on it needs a bar behind it.
document.addEventListener('scroll', () => document.documentElement.classList.toggle('scrolled', window.scrollY > 2), {
  passive: true,
});

/** The letters first, or the titles jump on opening; never longer than this for them. */
const FONT_WAIT = 700;
const letters = Promise.all(
  ['800 1em "Barlow Condensed"', '400 1em Barlow', '500 1em Barlow', '600 1em Barlow'].map((f) => document.fonts.load(f)),
);
void Promise.race([letters.catch(() => {}), new Promise((r) => setTimeout(r, FONT_WAIT))]).then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
);
