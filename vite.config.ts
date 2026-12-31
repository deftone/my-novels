import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Relative Pfade: Die App läuft unter jeder Adresse, auch in einem Unterordner von GitHub Pages.
  base: './',
  plugins: [react()],
  test: { include: ['src/**/*.test.{ts,tsx}'] },
})
