import { signs, glyphs } from './chart.js'
import { t } from './language.js'

const rulers = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter']
const wheel = document.querySelector('.zodiac')
let selected = 0

export function renderZodiac() {
  wheel.setAttribute('aria-label', t('Explore the zodiac'))
  wheel.querySelectorAll('button').forEach((button, index) => {
    button.setAttribute('aria-label', t(signs[index]))
    button.setAttribute('aria-pressed', String(index === selected))
  })
  wheel.querySelector('output').innerHTML = `<span>${glyphs[selected]}</span><strong>${t(signs[selected])}</strong><small>${t('Ruler')} · ${t(rulers[selected])}</small>`
}

glyphs.forEach((glyph, index) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.style.setProperty('--angle', index * 30 + 'deg')
  button.textContent = glyph
  button.onclick = () => {
    selected = index
    renderZodiac()
  }
  wheel.append(button)
})
