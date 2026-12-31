import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Relative Pfade: Die App läuft unter jeder Adresse, auch in einem Unterordner von GitHub Pages.
  base: './',
  plugins: [
    react(),
    VitePWA({
      // Neue Versionen erst nach Bestätigung laden, damit keine Eingabe verloren geht.
      registerType: 'prompt',
      manifest: {
        name: 'MyNovels',
        short_name: 'MyNovels',
        description: 'Buchideen sammeln und planen',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#fbf8f2',
        theme_color: '#fbf8f2',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // Diese Dateien liegen auf dem Gerät bereit, damit die App auch im Flugmodus startet.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
    }),
  ],
  test: { include: ['src/**/*.test.{ts,tsx}'] },
})
