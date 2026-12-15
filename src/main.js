import { locale, setupLanguage, t } from './language.js'
import { setupCityPicker } from './city-picker.js'
import { demoActive, profilesEnabled } from './demo.js'
import { defaultCity, localDate } from './panchang.js'
import { weeklyReading } from './weekly.js'
import './style.css'
import { renderZodiac } from './zodiac.js'
import { calculateChart, degreesInSign, glyphs, signs } from './chart.js'

const form = document.querySelector('#birth-form')
const date = document.querySelector('#birth-date')
const time = document.querySelector('#birth-time')
const unknown = document.querySelector('#unknown-time')
const cityInput = document.querySelector('#birth-city')
const list = document.querySelector('#city-options')
const cityHelp = document.querySelector('#city-help')
const error = document.querySelector('#form-error')
const result = document.querySelector('#result')
const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
function setMaxDate(city) {
  date.max = localDate(city?.timezone ?? browserZone)
}
const cityPicker = setupCityPicker({
  cityInput, list, cityHelp, onSelect: setMaxDate, onEdit: () => setMaxDate(),
})
setMaxDate()

let errorMessage = ''
let currentChart
let translateProfiles

function showError(message = '') {
  errorMessage = message
  error.textContent = t(message)
  error.hidden = !message
}

unknown.addEventListener('change', () => {
  time.disabled = unknown.checked
  time.required = !unknown.checked
})

const gridPlaces = [[1,2],[1,3],[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[3,1],[2,1],[1,1]]
const grahaSymbols = { Sun: '☉', Moon: '☽', Mars: '♂', Mercury: '☿', Jupiter: '♃', Venus: '♀', Saturn: '♄', Rahu: '☊', Ketu: '☋' }

let selectedPlanet = 'Moon'

function grahaLabel(name) {
  return `<button type="button" class="graha-label" data-planet="${name}"><span class="graha-icon" aria-hidden="true">${grahaSymbols[name]}</span>${t(name)}</button>`
}

function chartGrid(chart) {
  return signs.map((sign, index) => {
    const [row, column] = gridPlaces[index]
    const bodies = chart.planets.filter((planet) => planet.sign === index)
    const ascends = chart.rising?.sign === index
    return `<div class="chart-cell${ascends ? ' rising-cell' : ''}" style="grid-area:${row}/${column}">
      <small><span aria-hidden="true">${glyphs[index]}</span> ${t(sign)}</small>
      <div class="chart-symbols">${ascends ? `<abbr title="${t('Ascendant')}">${t('Asc')}</abbr>` : ''}${bodies.map(({ name }) => grahaLabel(name)).join('')}</div>
    </div>`
  }).join('')
}

const weekly = document.querySelector('#weekly')
const weekChoice = document.querySelector('#reading-week')
const weeklyOutput = document.querySelector('#weekly-output')

function renderWeekly() {
  const city = cityPicker.selected
  weekly.hidden = false
  document.querySelector('#weekly-unknown').hidden = Boolean(currentChart.rising)
  document.querySelector('#weekly-controls').hidden = !currentChart.rising
  weeklyOutput.replaceChildren()
  if (!currentChart.rising) return
  try {
    const { start, end, themes, previousStart, previousEnd } = weeklyReading(currentChart, city, Number(weekChoice.value))
    const dates = new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeZone: 'UTC' })
    const range = dates.formatRange(new Date(start), new Date(end))
    const previousRange = dates.formatRange(new Date(previousStart), new Date(previousEnd))
    weeklyOutput.innerHTML = `<h3>${range}</h3><p id="weekly-basis"></p>
      <p>${t('These traditional reflections use Monday’s noon positions in the birthplace time zone.')}</p>
      <p>${t('Compared with')} ${previousRange}</p>
      <div class="guide-grid">${themes.map(({ name, sign, house, previousHouse, previousSign, prompt }) => `<article>
        <h3>${t(name === 'Sun' ? 'Personal priorities' : 'Communication')}</h3><p>${t(prompt)}</p>
        <small>${t(name)} · ${t(signs[sign])} · ${t('House')} ${house.toLocaleString(locale())}</small>
        <p>${previousHouse === house ? t('Same placement as last week.') : t('Changed since last week')}</p>
        <div class="week-comparison">
          <span>${t('Previous week')}<br>${t(signs[previousSign])} · ${t('House')} ${previousHouse.toLocaleString(locale())}</span>
          <span>${t('Selected week')}<br>${t(signs[sign])} · ${t('House')} ${house.toLocaleString(locale())}</span>
        </div>
      </article>`).join('')}</div>`
    weeklyOutput.querySelector('#weekly-basis').textContent = `${t('Birth ascendant')} · ${t(signs[currentChart.rising.sign])} · ${city.timezone}`
  } catch {
    weeklyOutput.textContent = t('This week’s reading is unavailable. Try another week.')
  }
}
weekChoice.addEventListener('change', renderWeekly)

function renderChart(chart, reveal = false) {
  const formatter = new Intl.DateTimeFormat(locale(), { dateStyle: 'long', timeZone: 'UTC' })
  const number = new Intl.NumberFormat(locale(), { useGrouping: false })
  const { rising, moon, nakshatra, pada, planets } = chart
  result.innerHTML = `
    <div class="result-heading">
      <div><p class="eyebrow"><span></span> ${t('YOUR JANAM KUNDLI')}</p><h2 id="result-title" tabindex="-1">${t('Your birth chart')}</h2><p id="birth-summary"></p><a class="text-link" href="#weekly">${t('Your weekly reading')}</a></div>
      <a class="text-link" href="#birth-date">${t('Edit birth details ↑')}</a>
    </div>
    ${rising ? '' : `<div class="notice"><p>${t('Birth time is unknown. Planetary placements are estimated at')} ${new Intl.DateTimeFormat(locale(), { timeZone: cityPicker.selected.timezone, hour: '2-digit', minute: '2-digit' }).format(chart.instant)}. ${t('Ascendant and houses are omitted.')}</p>
      <p>${t('Possible Moon placements across this local date')}</p>
      <ul>${chart.possibilities.map(p => `<li>${t(signs[p.sign])} · ${t(p.star)} · ${t('Pada')} ${number.format(p.pada)}</li>`).join('')}</ul></div>`}
    <div class="summaries">
      <article><span aria-hidden="true">${rising ? glyphs[rising.sign] : '–'}</span><h3>${t('Ascendant')}</h3><p>${rising ? t(signs[rising.sign]) : t('Birth time required')}</p></article>
      <article><span aria-hidden="true">☾</span><h3>${t('Moon sign')}</h3><p>${chart.possibilities ? [...new Set(chart.possibilities.map(p => t(signs[p.sign])))].join(' / ') : t(signs[moon.sign])}</p></article>
      <article><span aria-hidden="true">✧</span><h3>${t('Nakshatra')}</h3><p>${chart.possibilities ? [...new Set(chart.possibilities.map(p => t(p.star)))].join(' / ') : `${t(nakshatra)} · ${t('Pada')} ${number.format(pada)}`}</p></article>
    </div>
    <div class="chart-actions"><button type="button" id="print-chart">${t('Print Kundli')}</button>
    <button type="button" id="enlarge-chart" aria-pressed="false">${t('Enlarge chart')}</button></div>
    <div class="result-detail">
      <div class="detail-card"><h3>${t('Rashi chart')}</h3><p>${t('South Indian layout')} · D1</p><p class="chart-hint">${t('Select a planet to see its placement.')}</p><div class="chart-scroll"><div class="chart-grid">${chartGrid(chart)}<div class="chart-center" aria-live="polite"></div></div></div></div>
      <div class="detail-card"><h3>${t('Planetary placements')}</h3>
        <table><thead><tr><th scope="col">${t('Graha')}</th><th scope="col">${t('Sign')}</th><th scope="col">${t('Degree')}</th>${rising ? `<th scope="col">${t('House')}</th>` : ''}</tr></thead>
        <tbody>${planets.map((planet) => `<tr data-row="${planet.name}"><th scope="row">${grahaLabel(planet.name)}</th><td>${t(signs[planet.sign])}</td><td>${degreesInSign(planet.longitude)}</td>${rising ? `<td>${number.format(planet.house)}</td>` : ''}</tr>`).join('')}</tbody></table>
      </div>
    </div>`
  result.querySelector('#birth-summary').textContent = [
    formatter.format(new Date(date.value)), unknown.checked ? t('Time unknown') : time.value, t(cityPicker.selected.city), cityPicker.selected.timezone,
  ].join(' · ')
  function selectPlanet(name) {
    selectedPlanet = name
    const planet = planets.find(item => item.name === name)
    for (const button of result.querySelectorAll('[data-planet]')) {
      button.setAttribute('aria-pressed', String(button.dataset.planet === name))
    }
    for (const row of result.querySelectorAll('[data-row]')) {
      row.classList.toggle('selected-row', row.dataset.row === name)
    }
    result.querySelector('.chart-center').innerHTML = `
      <b class="graha-icon" aria-hidden="true">${grahaSymbols[name]}</b>
      <strong>${t(name)}</strong><span>${t(signs[planet.sign])}</span>
      <span>${degreesInSign(planet.longitude)}</span>
      ${rising ? `<small>${t('House')} ${number.format(planet.house)}</small>` : ''}`
  }
  for (const button of result.querySelectorAll('[data-planet]')) {
    button.onclick = () => selectPlanet(button.dataset.planet)
  }
  selectPlanet(selectedPlanet)
  result.querySelector('#print-chart').onclick = () => window.print()
  const enlarge = result.querySelector('#enlarge-chart')
  enlarge.onclick = () => {
    const expanded = result.querySelector('.chart-scroll').classList.toggle('expanded')
    enlarge.setAttribute('aria-pressed', String(expanded))
    enlarge.textContent = t(expanded ? 'Standard chart size' : 'Enlarge chart')
    if (expanded) result.querySelector('.chart-scroll').scrollIntoView({block: 'nearest'})
  }
  result.hidden = false
  renderWeekly()
  if (!reveal) return
  const heading = result.querySelector('#result-title')
  heading.focus({ preventScroll: true })
  result.scrollIntoView({ block: 'start' })
}

form.addEventListener('input', () => {
  showError()
  weekly.hidden = true
  weeklyOutput.replaceChildren()
  weekChoice.value = '0'
  currentChart = undefined
  result.hidden = true
  result.replaceChildren()
})

form.addEventListener('submit', (event) => {
  event.preventDefault()
  setMaxDate(cityPicker.selected)
  if (!date.value || !date.validity.valid) {
    showError(date.value ? 'Choose a birth date from 1900 through today.' : 'Enter your birth date.')
    date.focus()
    return
  }
  if (!unknown.checked && !time.value) {
    showError('Enter your birth time or select the unknown-time option.')
    time.focus()
    return
  }
  if (!cityPicker.selected) {
    showError('Select a birthplace from the suggestions to continue.')
    cityInput.focus()
    return
  }
  try {
    selectedPlanet = 'Moon'
    currentChart = calculateChart({ date: date.value, time: unknown.checked ? null : time.value, city: cityPicker.selected })
    showError()
    renderChart(currentChart, true)
  } catch (failure) {
    const message = failure.message
    showError(message?.startsWith('That local') ? message : 'The chart could not be calculated. Check your birth details and try again.')
  }
})

renderZodiac()
setupLanguage(() => {
  renderZodiac()
  translateProfiles?.()
  cityPicker.translate()
  showError(errorMessage)
  if (currentChart) renderChart(currentChart)
})
form.noValidate = true
form.querySelector('button[type=submit]').disabled = false

if (new URLSearchParams(location.search).get('profile') === 'demo' && demoActive()) {
  date.value = '1990-06-15'
  time.value = '09:00'
  cityPicker.select(defaultCity)
  form.requestSubmit()
}

if (profilesEnabled) {
  import('./profiles.js').then(({ setupProfiles }) => {
    translateProfiles = setupProfiles({
      getBirth() {
        if (!currentChart) return null
        const { city, country, province, lat, lng, timezone } = cityPicker.selected
        return { date: date.value, time: unknown.checked ? null : time.value, city: { city, country, province: province || '', lat, lng, timezone } }
      },
      openBirth(birth) {
        form.dispatchEvent(new Event('input'))
        date.value = birth.date
        time.value = birth.time || ''
        unknown.checked = birth.time === null
        unknown.dispatchEvent(new Event('change'))
        cityPicker.select(birth.city)
        weekChoice.value = '0'
        form.requestSubmit()
      },
      clearBirth() {
        form.reset()
        unknown.dispatchEvent(new Event('change'))
        cityInput.dispatchEvent(new Event('input', { bubbles: true }))
      },
    })
  }).catch(() => showError('Saved profiles are unavailable.'))
}
