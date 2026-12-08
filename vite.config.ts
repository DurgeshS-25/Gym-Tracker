import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
  // heic2any (~1.3 MB) is its own lazy chunk, only downloaded for HEIC photos
  // the browser can't decode itself, so its size doesn't affect normal loads.
  build: { chunkSizeWarningLimit: 1500 },
})
