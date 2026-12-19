import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',   // relative paths: works at any host path (domain root, subfolder, GitHub Pages)
  build: { target: 'es2022' },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,   // registered from src/main.tsx
      includeAssets: ['icon.svg', 'icon-180.png'],
      manifest: {
        name: 'Kaizen Math',
        short_name: 'Kaizen Math',
        description: 'Daily 15-minute training toward olympiad-level math.',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the whole app (JS, CSS, KaTeX + Figtree fonts) so it opens instantly offline.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        cleanupOutdatedCaches: true,
        // A new deploy takes over immediately instead of waiting until every tab is closed;
        // registerSW then reloads the page into it.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
});
