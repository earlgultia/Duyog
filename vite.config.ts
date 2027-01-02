import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [react(), tailwindcss(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['praisely-app-icon-v5-192.png', 'praisely-app-icon-v5-512.png', 'praisely-app-icon-maskable-512.png', 'praisely-apple-touch-icon-v5.png'],
    manifest: {
      name: 'Praisely',
      short_name: 'Praisely',
      description: 'Prepare worship songs, organize team rooms, and follow live presentations together.',
      theme_color: '#10120f',
      background_color: '#10120f',
      display: 'standalone',
      id: '/login',
      start_url: '/login',
      scope: '/',
      related_applications: [
        { platform: 'webapp', url: '/manifest.webmanifest', id: 'https://praiselyweb.vercel.app/login' },
      ],
      categories: ['music', 'productivity'],
      shortcuts: [
        { name: 'Song Library', short_name: 'Songs', url: '/songs', icons: [{ src: '/praisely-app-icon-v5-192.png', sizes: '192x192', type: 'image/png' }] },
        { name: 'Worship Rooms', short_name: 'Rooms', url: '/rooms', icons: [{ src: '/praisely-app-icon-v5-192.png', sizes: '192x192', type: 'image/png' }] },
        { name: 'Live Sessions', short_name: 'Sessions', url: '/sessions', icons: [{ src: '/praisely-app-icon-v5-192.png', sizes: '192x192', type: 'image/png' }] },
      ],
      icons: [
        { src: '/praisely-app-icon-v5-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/praisely-app-icon-v5-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/praisely-app-icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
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
