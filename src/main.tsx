import '@fontsource-variable/inter';
import '@fontsource-variable/archivo/wdth.css';
import './styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';

// iOS only shows :active press states when a touch listener exists.
document.addEventListener('touchstart', () => {}, { passive: true });

/** The letters first, or the titles jump from narrow to wide on opening; never longer than this for them. */
const FONT_WAIT = 700;
const letters = Promise.all(['900 1em "Archivo Variable"', '500 1em "Inter Variable"'].map((f) => document.fonts.load(f)));
void Promise.race([letters.catch(() => {}), new Promise((r) => setTimeout(r, FONT_WAIT))]).then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
);
