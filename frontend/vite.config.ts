import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // Escuchar en 0.0.0.0 para permitir conexiones desde fuera del contenedor Docker
    port: 3000,
    strictPort: true, // Evita que Vite salte a otro puerto y desincronice el mapeo 3000:3000 de Docker
    open: false,
    watch: {
      usePolling: true, // Necesario para detectar cambios en tiempo real con volúmenes en Windows/macOS
    },
    proxy: {
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
      },
      '/uploads': {
        target: process.env.VITE_PROXY_TARGET || 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
