import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { config } from './demo.js'

export const emulatorUrl = import.meta.env.VITE_AUTH_EMULATOR_URL
if (emulatorUrl) {
  const loopback = ['localhost', '127.0.0.1']
  if (!loopback.includes(location.hostname) || !loopback.includes(new URL(emulatorUrl).hostname)) {
    throw new Error('Local emulator configuration requires localhost.')
  }
}
export const app = initializeApp(config)
export const auth = getAuth(app)
if (emulatorUrl) {
  connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true })
  auth.settings.appVerificationDisabledForTesting = true
}
