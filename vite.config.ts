import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [react(), tailwindcss(), VitePWA({
    registerType: 'prompt',
    includeAssets: ['icon.svg'],
    manifest: {
      name: 'DUYOG — Duyog sa Pagdayeg',
      short_name: 'DUYOG',
      description: 'A shared songbook and synchronized worship presentation workspace.',
      theme_color: '#10120f',
      background_color: '#10120f',
      display: 'standalone',
      start_url: '/',
      scope: '/',
      icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
    },
    workbox: {
      navigateFallback: '/index.html',
      navigateFallbackDenylist: [/^\/api\//, /^\/functions\//],
      globPatterns: ['**/*.{js,css,html,svg,ico,png,woff2}'],
      cleanupOutdatedCaches: true,
    },
  })],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
