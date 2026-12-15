import { locale, setupLanguage, t } from './language.js'
import './style.css'
import { setupCityPicker } from './city-picker.js'
import { calculatePanchang, defaultCity, localDate, moveDate } from './panchang.js'

const query = (selector) => document.querySelector(selector)
const date = query('#panchang-date')
const results = query('#panchang-results')
const error = query('#panchang-error')
const previous = query('#previous-day')
const next = query('#next-day')
const today = query('#reset-day')
let followToday = true
let lastToday

const cityPicker = setupCityPicker({
  cityInput: query('#panchang-city'),
  list: query('#panchang-options'),
  cityHelp: query('#panchang-city-help'),
  onEdit: render,
  onSelect: refresh,
})

function showError(message) {
  error.hidden = !message
  error.textContent = t(message)
  results.replaceChildren()
}

function formatTithi(tithi) {
  return tithi ? `${t(tithi.name)} · ${t(tithi.paksha)}` : t('Unavailable')
}

function render() {
  const city = cityPicker.selected
  if (city) lastToday = localDate(city.timezone)
  const day = date.value
  previous.disabled = !city || !day || !date.validity.valid || day <= date.min
  next.disabled = !city || !day || !date.validity.valid || day >= date.max
  today.disabled = !city
  if (!city || !day || !date.validity.valid) {
    showError(!city ? 'Choose a city from the suggestions to see its Panchang.' : 'Choose a date between 1900 and 2100.')
    return
  }
  let data
  try {
    data = calculatePanchang(day, city)
  } catch (failure) {
    showError(failure.message)
    return
  }
  showError('')
  const time = new Intl.DateTimeFormat(locale(), { timeStyle: 'short', timeZone: city.timezone })
  const dateLabel = new Intl.DateTimeFormat(locale(), { dateStyle: 'full', timeZone: 'UTC' })
  const formatTime = (instant) => {
    if (!instant) return t('Unavailable')
    const actualDay = localDate(city.timezone, instant)
    const suffix = actualDay < day ? ` (${t('previous day')})` : actualDay > day ? ` (${t('next day')})` : ''
    return time.format(instant) + suffix
  }
  const formatWindow = (window, unavailable = t('Unavailable')) => window ? window.map(formatTime).join(' – ') : unavailable
  const { sunrise, sunset, windows, atStart, atSunrise, current, transitions, isWednesday } = data
  results.innerHTML = `
    <section class="panchang-card lunar-card" aria-labelledby="lunar-title">
      <div>
        <p class="eyebrow" id="panchang-location"></p>
        <h2 id="lunar-title">${t('Tithi')}</h2>
        <p class="day-label">${dateLabel.format(new Date(day))}</p>
        <dl class="tithi-details">
          <div><dt>${t(sunrise ? 'At sunrise' : 'At start of day')}</dt><dd>${formatTithi(atSunrise ?? atStart)}</dd></div>
          ${current ? `<div><dt>${t('Current tithi')}</dt><dd>${formatTithi(current)}</dd></div>` : ''}
        </dl>
      </div>
      <div class="transition-list">
        <h3>${t('Tithi transitions')}</h3>
        ${transitions.length ? `<ul>${transitions.map(({ at, to }) => `<li><time datetime="${at.toISOString()}">${formatTime(at)}</time><span>${formatTithi(to)} ${t('begins')}</span></li>`).join('')}</ul>` : `<p>${t('No tithi change on this local date.')}</p>`}
      </div>
    </section>
    <section class="timing-grid" aria-label="${t('Local timings')}">
      <article class="panchang-card"><h3>${t('Sunrise & sunset')}</h3><dl class="timing-details"><div><dt>${t('Sunrise')}</dt><dd>${formatTime(sunrise)}</dd></div><div><dt>${t('Sunset')}</dt><dd>${formatTime(sunset)}</dd></div></dl></article>
      <article class="panchang-card"><h3>${t('Rahu Kaal')}</h3><p class="timing-value">${formatWindow(windows.rahu)}</p><p>${t('Traditionally avoided for starting new activities.')}</p></article>
      <article class="panchang-card"><h3>${t('Favourable windows')}</h3><dl class="timing-details"><div><dt>${t('Brahma Muhurat')}</dt><dd>${formatWindow(windows.brahma)}</dd></div><div><dt>${t('Abhijit Muhurat')}</dt><dd>${formatWindow(windows.abhijit, t(isWednesday ? 'Omitted on Wednesday' : 'Unavailable'))}</dd></div></dl></article>
    </section>`
  query('#panchang-location').textContent = `${t(city.city)}, ${t(city.country)} · ${city.timezone}`
}

function refresh() {
  if (followToday && cityPicker.selected) date.value = localDate(cityPicker.selected.timezone)
  render()
}

function navigate(days) {
  followToday = false
  date.value = moveDate(date.value, days)
  render()
}

previous.addEventListener('click', () => navigate(-1))
next.addEventListener('click', () => navigate(1))
date.addEventListener('change', () => {
  followToday = false
  render()
})
today.addEventListener('click', () => {
  followToday = true
  refresh()
})
setupLanguage(() => {
  cityPicker.translate()
  render()
})
cityPicker.select(defaultCity)
setInterval(() => {
  if (!cityPicker.selected || !date.value) return
  const todayInCity = localDate(cityPicker.selected.timezone)
  if (followToday || date.value === todayInCity || lastToday !== todayInCity) refresh()
}, 60000)
