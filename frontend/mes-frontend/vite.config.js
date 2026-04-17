import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  
  define: {
    'process.env': {},
    global: 'globalThis',
  },
  
  server: {
    port: 5173,
    open: true,
    host: true,
  },
  
  build: {
    outDir: 'dist',
    sourcemap: false,
    minify: 'esbuild',
    target: 'es2015',
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          export: ['xlsx', 'file-saver'],
        },
      },
    },
  },
  
  optimizeDeps: {
    include: ['react', 'react-dom', 'xlsx', 'file-saver'],
    esbuildOptions: {
      define: { global: 'globalThis' },
    },
  },
  
  resolve: {
    alias: {
      '@': '/src',
      '@context': '/src/context',
    },
  },
})