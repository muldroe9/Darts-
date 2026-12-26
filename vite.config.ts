import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // The app registers the worker itself (src/ui/update.ts), to check for updates and reload at a good moment.
      injectRegister: false,
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'OCHE',
        short_name: 'OCHE',
        description: 'Darts scorebord voor je telefoon en tablet.',
        lang: 'nl',
        start_url: '.',
        display: 'standalone',
        background_color: '#0B0B0C',
        theme_color: '#0B0B0C',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // A new version takes over at once instead of waiting until every window of the app is closed,
      // which on an iPhone can be never.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        skipWaiting: true,
        clientsClaim: true,
        // Speech is only for who uses it: kept from the first time on, so it works without internet after that.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.endsWith('.wasm') || url.pathname.endsWith('/speech/nl.tar.gz'),
            handler: 'CacheFirst',
            options: { cacheName: 'oche-speech' },
          },
        ],
      },
    }),
  ],
  test: { environment: 'node' },
});
