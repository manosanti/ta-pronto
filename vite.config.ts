import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './', // abre de qualquer pasta ou subdomínio
  build: { target: 'es2021', chunkSizeWarningLimit: 1500 },
  plugins: [react()],
})
