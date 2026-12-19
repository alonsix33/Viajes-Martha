import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // se registra en main.jsx (antes se registraba dos veces)
      includeAssets: ['apple-touch-icon.png', 'favicon-32.png'],
      manifest: {
        name: 'Taxi Martha',
        short_name: 'Taxi Martha',
        description: 'Saldo, viajes y depósitos de Taxi Martha',
        lang: 'es-PE',
        theme_color: '#0891B2',
        background_color: '#F1F5F6',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // La API no se guarda en el service worker: los últimos datos los guarda la app con su hora.
        // Solo las letras del alfabeto latino (las tildes y la ñ están ahí) y el ícono de inicio
        globPatterns: ['**/*.{js,css,html}', '**/*-latin-wght-normal-*.woff2', 'apple-touch-icon.png', 'icon-192.png'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  server: { port: 5173 },
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: ['es2020', 'safari14'], // el iPhone 7 de Marta (iOS 15)
    rollupOptions: { output: { manualChunks: { 'react-vendor': ['react', 'react-dom', 'react-router-dom'], 'socket-vendor': ['socket.io-client'] } } },
  },
})
