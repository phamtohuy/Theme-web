import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        maximumFileSizeToCacheInBytes: 5000000 // 5 MB
      },
      manifest: {
        name: "Ứng dụng ôn tập và thi trực tuyến",
        short_name: "Ôn tập & Thi",
        theme_color: "#1565c0",
        background_color: "#ffffff",
        display: "standalone",
        icons: [
          {
            src: "/logo-192x192.png",
            sizes: "192x192",
            type: "image/png"
          },
          {
            src: "/logo-512x512.png",
            sizes: "512x512",
            type: "image/png"
          }
        ]
      }
    })
  ],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  build: {
    sourcemap: false,
  }
});
