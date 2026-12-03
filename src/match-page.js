import './style.css'
import { setupCityPicker } from './city-picker.js'
import { locale, setupLanguage, t } from './language.js'
import { calculateMatch, maxScore } from './matching.js'
import { signs } from './chart.js'
import { localDate } from './panchang.js'

const form = document.querySelector('#matching-form')
const output = document.querySelector('#match-result')
const error = document.querySelector('#match-error')
const submit = form.querySelector('button[type=submit]')
const fields = ['groom', 'bride'].map((role) => {
  const field = (key) => document.querySelector(`#${role}-${key}`)
  const date = field('date')
  const time = field('time')
  const unknown = field('unknown')
  const cityInput = field('city')
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  function setMaxDate(city) {
    date.max = localDate(city?.timezone ?? browserZone)
  }
  const cityPicker = setupCityPicker({
    cityInput, list: field('options'), cityHelp: field('help'),
    onSelect: setMaxDate, onEdit: () => setMaxDate(),
  })
  setMaxDate()

  unknown.addEventListener('change', () => {
    time.disabled = unknown.checked
    time.required = !unknown.checked
  })

  return { name: role === 'groom' ? 'Groom' : 'Bride', date, time, unknown, cityInput, cityPicker }
})
let match
let issue

function showIssue(nextIssue) {
  issue = nextIssue
  error.hidden = !issue
  error.textContent = issue ? [issue.person && t(issue.person), t(issue.message)].filter(Boolean).join(': ') : ''
}

function renderMatch(reveal = false) {
  if (!match) return
  const number = new Intl.NumberFormat(locale())
  const formatRange = ({ min, max }) => min === max ? number.format(min) : `${number.format(min)}–${number.format(max)}`
  const summarize = (profiles) => [...new Set(profiles.map(({ sign, nakshatra }) =>
    `${t(signs[sign])} · ${t(nakshatra)}`,
  ))]
  const formatPair = (pair) => pair.map((item) => typeof item === 'number' ? number.format(item) : t(item)).join(' ↔ ')
  const placementLists = [summarize(match.groomProfiles), summarize(match.brideProfiles)]
  const hasUnknownTime = fields.some(({ unknown }) => unknown.checked)
  const varyingScore = match.scores.some(({ points }) => points.min !== points.max)
  output.innerHTML = `
    <header class="panchang-card match-score">
      <div><h2 id="match-result-title" tabindex="-1">${t('Matching result')}</h2>
      <p>${t(match.total.min === match.total.max ? 'Ashtakoota score' : 'Possible Ashtakoota score')}</p></div>
      <p class="score-number">${formatRange(match.total)} <span>/ ${number.format(maxScore)}</span></p>
    </header>
    ${hasUnknownTime ? `<p class="notice match-notice">${t(varyingScore
      ? 'Birth time is unknown for at least one person. Ranges show how the score can change with the Moon’s placement on that local date.'
      : 'Birth time is unknown for at least one person. The possible lunar placements on those local dates give the same factor scores.')}</p>` : ''}
    <div class="match-profiles match-summary">${placementLists.map((placements, index) => `
      <article class="panchang-card"><h3>${t(fields[index].name)}</h3>
      <p>${t('Moon sign and nakshatra')}</p><ul>${placements.map((label) => `<li>${label}</li>`).join('')}</ul>
      <p id="match-location-${index}"></p>
      <a class="text-link" href="#${index === 0 ? 'groom' : 'bride'}-date">${t('Edit birth details ↑')}</a></article>`).join('')}</div>
    <h3 class="match-breakdown-title">${t('Score by factor')}</h3>
    <p class="match-order-note">${t('Each pair is shown in groom, then bride order. Multiple pairs reflect possible lunar placements.')}</p>
    <ol class="match-factors">
      ${match.scores.map(({ name, max, description, points, basis }) => `
        <li class="panchang-card">
          <div class="factor-heading"><h4>${t(name)}</h4><strong>${formatRange(points)} / ${number.format(max)}</strong></div>
          <p class="factor-basis">${basis.map(formatPair).join(' · ')}</p>
          <p>${t(description)}</p>
          ${points.min !== points.max ? `<p class="factor-variable">${t('Varies with birth time')}</p>` : ''}
        </li>`).join('')}
    </ol>`
  fields.forEach(({ cityPicker, time, unknown, date }, index) => {
    const city = cityPicker.selected
    output.querySelector(`#match-location-${index}`).textContent = [date.value, unknown.checked ? t('Time unknown') : time.value, t(city.city), city.timezone].join(' · ')
  })
  output.hidden = false
  if (reveal) {
    output.querySelector('#match-result-title').focus({ preventScroll: true })
    output.scrollIntoView({ block: 'start' })
  }
}

class InputIssue extends Error {
  constructor(message, control, person) {
    super(message)
    this.control = control
    this.person = person
  }
}

function readBirth({ name, date, time, unknown, cityInput, cityPicker }) {
  const city = cityPicker.selected
  if (!date.value) throw new InputIssue('Enter your birth date.', date, name)
  if (date.value < date.min || (city && date.value > localDate(city.timezone))) {
    throw new InputIssue('Choose a birth date from 1900 through today.', date, name)
  }
  if (!unknown.checked && !time.value) throw new InputIssue('Enter your birth time or select the unknown-time option.', time, name)
  if (!city) throw new InputIssue('Select a birthplace from the suggestions to continue.', cityInput, name)
  return { date: date.value, time: unknown.checked ? null : time.value, city }
}

form.addEventListener('input', () => {
  match = undefined
  output.hidden = true
  output.replaceChildren()
  showIssue()
})

form.addEventListener('submit', (event) => {
  event.preventDefault()
  try {
    match = calculateMatch(...fields.map(readBirth))
    showIssue()
    renderMatch(true)
  } catch (failure) {
    if (failure instanceof InputIssue) {
      showIssue(failure)
      failure.control.focus()
    } else {
      showIssue({
        person: '',
        message: failure.message?.startsWith('That local') ? failure.message : 'The match could not be calculated. Check both birth records and try again.',
      })
    }
  }
})

setupLanguage(() => {
  fields.forEach(({ cityPicker }) => cityPicker.translate())
  showIssue(issue)
  renderMatch()
})
form.noValidate = true
submit.disabled = false
