import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    // PGlite は WASM を自前で読み込むため、Vite の事前バンドルから外す
    exclude: ['@electric-sql/pglite'],
  },
})
