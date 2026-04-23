import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5001', // El puerto de tu server.js
        changeOrigin: true,
        secure: false,
      }
    }
  }
})