import { defineConfig } from 'vite'
import { seo } from './seo.ts'

export default defineConfig({
  root: 'web',
  plugins: [seo()],
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2020' },
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  server: {
    host: true,
    proxy: {
      // The server only answers pages from its own address, so it must see the one the browser asked for.
      '/api': { target: 'http://localhost:3100', changeOrigin: false },
      '/ws': { target: 'ws://localhost:3100', ws: true, changeOrigin: false },
    },
  },
})
