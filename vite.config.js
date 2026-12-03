import { defineConfig } from 'vite'

import { cityIndex } from './build/city-index.js'

export default defineConfig({
  plugins: [cityIndex()],
  build: {
    rollupOptions: {
      input: { kundli: 'index.html', today: 'today.html', matching: 'matching.html', account: 'account.html', reports: 'reports.html' },
    },
  },
})
