import { defineConfig, devices } from '@playwright/test'

const chromiumPath = process.env.TARA_CHROMIUM_PATH
const firebaseCli = process.env.TARA_FIREBASE_COMMAND ?? 'npx --yes firebase-tools@15.37.0'
const emulator = 'http://127.0.0.1:9099'
const baseURL = 'http://127.0.0.1:4319/Astrology_app/'

export default defineConfig({
  testDir: './auth-e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  workers: 1,
  use: {
    baseURL,
    trace: 'retain-on-failure',
    ...(chromiumPath ? { launchOptions: { executablePath: chromiumPath } } : {}),
  },
  projects: [
    { name: 'desktop-chromium', use: devices['Desktop Chrome'] },
    { name: 'mobile-chromium', use: devices['Pixel 7'] },
  ],
  webServer: [
    {
      command: `${firebaseCli} emulators:start --only auth,firestore --project demo-tara-ved`,
      // Auth Emulator exposes this versioned configuration endpoint once ready.
      url: `${emulator}/emulator/v1/projects/demo-tara-ved/config`,
      timeout: 180000,
    },
    {
      command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4319 --strictPort --bypass-lock --base /Astrology_app/',
      url: baseURL,
      env: {
        VITE_FIREBASE_PROFILES_ENABLED: 'true',
        VITE_FIREBASE_API_KEY: 'demo-api-key',
        VITE_FIREBASE_AUTH_DOMAIN: 'demo-tara-ved.firebaseapp.com',
        VITE_FIREBASE_PROJECT_ID: 'demo-tara-ved',
        VITE_FIREBASE_APP_ID: '1:111111111:web:demo',
        VITE_FIREBASE_SMS_ENABLED: process.env.TARA_TEST_SMS_ENABLED ?? 'true',
        VITE_AUTH_EMULATOR_URL: emulator,
      },
    },
  ],
})
