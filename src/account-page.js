import './style.css'
import { language, setupLanguage, t } from './language.js'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}
const emulatorUrl = import.meta.env.VITE_AUTH_EMULATOR_URL
const card = document.querySelector('.account-card')
const panels = Object.fromEntries(['loading', 'guest', 'session', 'unavailable'].map((state) => [
  state, document.querySelector(`#account-${state}`),
]))
const signIn = document.querySelector('#sign-in')
const signOut = document.querySelector('#sign-out')
const notice = document.querySelector('#account-error')
let message = ''

function showError(text = '') {
  message = text
  notice.textContent = t(message)
  notice.hidden = !message
}

function showPanel(state, focus = false) {
  for (const [name, panel] of Object.entries(panels)) panel.hidden = name !== state
  const title = panels[state].querySelector('h2')
  card.setAttribute('aria-labelledby', title.id)
  card.setAttribute('aria-busy', String(state === 'loading'))
  if (focus) {
    title.tabIndex = -1
    title.focus({ preventScroll: true })
  }
}

async function start() {
  if (Object.values(config).some((value) => !value)) {
    showPanel('unavailable')
    return
  }

  try {
    const endpoint = emulatorUrl ? new URL(emulatorUrl) : null
    const loopback = ['127.0.0.1', 'localhost']
    if (endpoint && (!loopback.includes(location.hostname) || !loopback.includes(endpoint.hostname))) {
      throw new Error('The auth emulator is for local testing.')
    }
    const [{ initializeApp }, firebase] = await Promise.all([import('firebase/app'), import('firebase/auth')])
    const auth = firebase.getAuth(initializeApp(config))
    if (endpoint) firebase.connectAuthEmulator(auth, endpoint.href, { disableWarnings: true })
    const google = new firebase.GoogleAuthProvider()
    let busy = false
    let user = null

    function renderUser(focus) {
      document.querySelector('#account-name').textContent = user?.displayName || ''
      document.querySelector('#account-email').textContent = user?.email || ''
      showPanel(user ? 'session' : 'guest', focus)
    }

    firebase.onAuthStateChanged(auth, (session) => {
      user = session
      if (!busy) renderUser(false)
    })

    async function run(action, fallback) {
      if (busy) return
      busy = true
      signIn.disabled = true
      signOut.disabled = true
      card.setAttribute('aria-busy', 'true')
      showError()

      try {
        user = await action()
        renderUser(true)
      } catch (error) {
        if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') return
        if (error.code === 'auth/popup-blocked') showError('Allow pop-ups for Tara Ved and try again.')
        else if (error.code === 'auth/network-request-failed') showError('Check your connection and try again.')
        else showError(fallback)
      } finally {
        busy = false
        signIn.disabled = false
        signOut.disabled = false
        card.setAttribute('aria-busy', 'false')
      }
    }

    signIn.addEventListener('click', () => {
      auth.languageCode = language
      run(async () => (await firebase.signInWithPopup(auth, google)).user, 'Google sign-in failed. Please try again.')
    })
    signOut.addEventListener('click', () => run(async () => {
      await firebase.signOut(auth)
      return null
    }, 'Sign-out failed. Please try again.'))
  } catch {
    showPanel('unavailable')
  }
}

setupLanguage(() => showError(message))
start()
