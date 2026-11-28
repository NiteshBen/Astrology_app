import hindi from './hi.js'

const preferenceKey = 'tara-ved-language'
export let language = 'en'

try {
  if (localStorage.getItem(preferenceKey) === 'hi') language = 'hi'
} catch {
  // The toggle also works when storage is blocked.
}

export function t(english) {
  return language === 'hi' && Object.hasOwn(hindi, english) ? hindi[english] : english
}

export function locale() {
  return language === 'hi' ? 'hi-IN' : 'en'
}

export function setupLanguage(onChange) {
  const translations = [
    ...Array.from(document.querySelectorAll('[data-i18n]'), (node) => {
      const english = node.textContent
      return () => { node.textContent = t(english) }
    }),
    ...['aria-label', 'placeholder', 'content'].flatMap((attribute) => {
      const marker = attribute === 'aria-label' ? 'label' : attribute
      return Array.from(document.querySelectorAll(`[data-i18n-${marker}]`), (node) => {
        const english = node.getAttribute(attribute)
        return () => node.setAttribute(attribute, t(english))
      })
    }),
  ]
  const button = document.querySelector('[data-language-toggle]')
  const label = button.firstElementChild

  function apply() {
    document.documentElement.lang = language
    translations.forEach((translate) => translate())
    label.lang = language === 'en' ? 'hi' : 'en'
    label.textContent = language === 'en' ? 'हिन्दी' : 'English'
    button.hidden = false
  }

  button.addEventListener('click', () => {
    language = language === 'en' ? 'hi' : 'en'
    try { localStorage.setItem(preferenceKey, language) } catch { /* Keep the current page usable. */ }
    apply()
    onChange()
  })
  apply()
}
