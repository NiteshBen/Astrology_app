import './style.css'
import { language, setupLanguage, t } from './language.js'

import { config, demoEnabled, demoActive, setDemo } from './demo.js'

const smsEnabled = import.meta.env.VITE_FIREBASE_SMS_ENABLED === 'true'
const resetStatus = document.querySelector('#reset-status')
const emulatorUrl = import.meta.env.VITE_AUTH_EMULATOR_URL
const card = document.querySelector('.account-card')
const panels = Object.fromEntries(['loading', 'guest', 'session', 'unavailable', 'preview', 'demo'].map((state) => [
  state, document.querySelector(`#account-${state}`),
]))
const emailForm = document.querySelector('#email-form')
const phoneForm = document.querySelector('#phone-form')
const codeForm = document.querySelector('#code-form')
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
  if (demoEnabled) {
    const refresh = () => showPanel(demoActive() ? 'demo' : 'preview')
    function change(active) {
      try {
        setDemo(active)
        showError()
        showPanel(active ? 'demo' : 'preview', true)
      } catch {
        showError('Allow tab storage to use the demo.')
      }
    }
    document.querySelector('#try-demo').addEventListener('click', () => change(true))
    document.querySelector('#leave-demo').addEventListener('click', () => change(false))
    window.addEventListener('pageshow', refresh)
    refresh()
    return
  }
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
    if (endpoint) auth.settings.appVerificationDisabledForTesting = true
    let busy = false
    let confirmation = null

    function resetPhone() {
      confirmation = null
      codeForm.reset()
      codeForm.hidden = true
      phoneForm.hidden = !smsEnabled
    }

    function renderUser(user, focus = false) {
      document.querySelector('#account-email').textContent = user?.email || user?.phoneNumber || ''
      resetStatus.hidden = true
      emailForm.reset()
      phoneForm.reset()
      resetPhone()
      showPanel(user ? 'session' : 'guest', focus)
    }

    firebase.onAuthStateChanged(auth, (user) => {
      if (!busy) renderUser(user)
    })

    async function run(action, fallback) {
      if (busy) return
      busy = true
      const controls = card.querySelectorAll('button, input')
      controls.forEach(control => { control.disabled = true })
      card.setAttribute('aria-busy', 'true')
      resetStatus.hidden = true
      auth.languageCode = language
      showError()
      try {
        await action()
      } catch (error) {
        const errors = {
          'auth/network-request-failed': 'Check your connection and try again.',
          'auth/too-many-requests': 'Too many attempts. Try again later.',
          'auth/weak-password': 'Choose a stronger password of at least six characters.',
          'auth/invalid-phone-number': 'Enter the country code starting with + and the mobile number.',
        }
        showError(errors[error.code] || fallback)
      } finally {
        busy = false
        controls.forEach(control => { control.disabled = false })
        card.setAttribute('aria-busy', 'false')
      }
    }

    emailForm.addEventListener('submit', event => {
      event.preventDefault()
      const register = event.submitter?.value === 'register'
      const authenticate = register ? firebase.createUserWithEmailAndPassword : firebase.signInWithEmailAndPassword
      run(async () => {
        const credential = await authenticate(auth, emailForm.elements.email.value.trim(), emailForm.elements.password.value)
        renderUser(credential.user, true)
      }, register ? 'Could not create the account. Check your email and password.' : 'Check your email and password and try again.')
    })

    document.querySelector('#reset-password').addEventListener('click', () => {
      const email = emailForm.elements.email
      if (!email.reportValidity()) return
      run(async () => {
        try {
          await firebase.sendPasswordResetEmail(auth, email.value.trim())
        } catch (error) {
          if (error.code !== 'auth/user-not-found') throw error
        }
        resetStatus.hidden = false
      }, 'Could not request a reset email. Please try again.')
    })
    emailForm.elements.email.addEventListener('input', () => { resetStatus.hidden = true })

    phoneForm.addEventListener('submit', event => {
      event.preventDefault()
      if (!smsEnabled) return
      const number = phoneForm.elements.phone.value.trim().replace(/[ ()-]/g, '')
      if (!/^\+[1-9]\d{6,14}$/.test(number)) {
        showError('Enter the country code starting with + and the mobile number.')
        return
      }
      run(async () => {
        const verifier = new firebase.RecaptchaVerifier(auth, 'captcha', { size: 'invisible' })
        try {
          confirmation = await firebase.signInWithPhoneNumber(auth, number, verifier)
          phoneForm.hidden = true
          codeForm.hidden = false
        } finally {
          verifier.clear()
          document.querySelector('#captcha').replaceChildren()
        }
      }, 'Could not send the code. Please try again later.').then(() => {
        if (!codeForm.hidden) codeForm.elements.code.focus()
      })
    })

    codeForm.addEventListener('submit', event => {
      event.preventDefault()
      if (!confirmation) return
      run(async () => renderUser((await confirmation.confirm(codeForm.elements.code.value)).user, true),
        'Check the code or request a new one.')
    })
    document.querySelector('#change-number').addEventListener('click', () => {
      resetPhone()
      showError()
      phoneForm.elements.phone.focus()
    })
    signOut.addEventListener('click', () => run(async () => {
      await firebase.signOut(auth)
      renderUser(null, true)
    }, 'Sign-out failed. Please try again.'))
  } catch {
    showPanel('unavailable')
  }
}

setupLanguage(() => showError(message))
start()
