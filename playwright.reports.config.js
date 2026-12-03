import { defineConfig, devices } from '@playwright/test'

const executablePath = process.env.TARA_CHROMIUM_PATH
export default defineConfig({
  testDir: './report-e2e',
  use: { baseURL: 'http://127.0.0.1:4326/Astrology_app/', launchOptions: { executablePath } },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 320, height: 700 } } },
  ],
  webServer: { command: 'npm run reports:review', url: 'http://127.0.0.1:4326/Astrology_app/' },
})
