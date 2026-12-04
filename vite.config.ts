import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: true, // 같은 공유기의 태블릿에서 접속하려면 필요
    port: 5173,
    proxy: {
      // 목 모드를 끄면 이 프록시를 통해 매장 PC의 FastAPI로 간다
      '/api': { target: 'http://localhost:8000', changeOrigin: true },
    },
  },
});
