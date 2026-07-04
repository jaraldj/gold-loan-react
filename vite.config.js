import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' makes the production build work even when opened from a file path
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5173,
    open: true,
    proxy: {
      // forward API calls to the Node backend during development
      '/api': 'http://localhost:4000'
    }
  }
})
