import { defineConfig, devices } from '@playwright/test'

const chromiumPath = process.env.TARA_CHROMIUM_PATH
const previewDist = process.env.TARA_PREVIEW_DIST === 'true'
const previewURL = 'http://127.0.0.1:4318/Astrology_app/'
const liveUrl = process.env.TARA_SITE_URL
const profiles = [
  { name: 'chromium', use: devices['Desktop Chrome'] },
  { name: 'firefox', use: devices['Desktop Firefox'] },
  { name: 'webkit', use: devices['Desktop Safari'] },
  { name: 'android', use: devices['Pixel 7'] },
  { name: 'iphone', use: devices['iPhone 13'] },
  {
    name: 'narrow',
    use: { ...devices['Pixel 7'], viewport: { width: 320, height: 760 } },
  },
]
const environments = previewDist
  ? [{ name: 'artifact', baseURL: previewURL }]
  : liveUrl
  ? [{ name: 'live', baseURL: new URL(liveUrl.replace(/\/?$/, '/')).href }]
  : [
      { name: 'dev', baseURL: 'http://127.0.0.1:4317/' },
      { name: 'production', baseURL: 'http://127.0.0.1:4318/Astrology_app/' },
    ]

export default defineConfig({
  testDir: './e2e',
  forbidOnly: Boolean(process.env.CI),
  workers: process.env.CI ? 2 : 3,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { trace: 'retain-on-failure' },
  projects: environments.flatMap(({ name, baseURL }) => profiles.filter(({ use }) => (
    !chromiumPath || use.defaultBrowserType === 'chromium'
  )).map((profile) => ({
    name: `${name}-${profile.name}`,
    use: {
      ...profile.use,
      baseURL,
      ...(chromiumPath ? { launchOptions: { executablePath: chromiumPath } } : {}),
    },
  }))),
  webServer: previewDist ? {
    command: 'npm run preview -- --host 127.0.0.1 --port 4318 --strictPort --bypass-lock --base /Astrology_app/',
    url: previewURL,
  } : liveUrl ? undefined : [
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4317 --strictPort --bypass-lock',
      url: environments[0].baseURL,
    },
    {
      command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4318 --strictPort --bypass-lock --base /Astrology_app/',
      url: environments[1].baseURL,
    },
  ],
})
