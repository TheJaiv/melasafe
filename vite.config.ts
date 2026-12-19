/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // Dev server only (C25, C26): pages reach a local `ai/.venv/bin/python api/alert.py` and `api/short.py`. Builds ignore it.
  server: { proxy: { '/api/alert': 'http://127.0.0.1:8789', '/api/short': 'http://127.0.0.1:8790' } },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'] },
})
