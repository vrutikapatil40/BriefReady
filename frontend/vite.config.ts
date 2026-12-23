import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// Local requests use the same origin and are forwarded to FastAPI.
const proxy = { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true } }
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { host: '127.0.0.1', port: 8443, strictPort: true, proxy },
  preview: { host: '127.0.0.1', port: 8443, strictPort: true, proxy },
})
