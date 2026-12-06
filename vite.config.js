import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  build: isSsrBuild ? {
    ssr: true,
    rollupOptions: { input: 'src/entry-server.jsx' },
    outDir: 'dist-ssr',
  } : {},
}))
