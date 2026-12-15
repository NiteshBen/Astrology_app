export const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const profilesEnabled = Object.values(config).every(Boolean) && import.meta.env.VITE_FIREBASE_PROFILES_ENABLED === 'true'
export const demoEnabled = Object.values(config).every(value => !value)
const key = 'grahmitr-demo-active'
export function demoActive() {
  try { return demoEnabled && sessionStorage.getItem(key) === '1' }
  catch { return false }
}
export function setDemo(active) {
  if (active && demoEnabled) sessionStorage.setItem(key, '1')
  else sessionStorage.removeItem(key)
}
