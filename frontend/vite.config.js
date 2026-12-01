import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'branding/logo.png',
        'branding/pwa-192.png',
        'branding/pwa-512.png',
      ],
      manifest: {
        name: 'Depósito Lay',
        short_name: 'Depósito Lay',
        description: 'Gestión sencilla para tu depósito de construcción.',
        theme_color: '#161719',
        background_color: '#f6f3ef',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        lang: 'es-CO',
        icons: [
          {
            src: '/branding/pwa-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/branding/pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
    }),
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
});
