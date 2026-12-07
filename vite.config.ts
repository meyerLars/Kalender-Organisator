import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Pfad der Seite auf GitHub Pages. Für eine andere Adresse: VITE_BASE=/anderer-pfad/ npm run build
const base = process.env.VITE_BASE ?? '/Kalender-Organisator/'

export default defineConfig({
  base,
  plugins: [react()],
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.{ts,js,mjs}'],
  },
})
