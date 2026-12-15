import { t } from './language.js'

import loadCities from 'virtual:grahmitr-city-index'
import { cityBucket } from './city-bucket.js'

export function setupCityPicker({ cityInput, list, cityHelp, onSelect = () => {}, onEdit = () => {} }) {
  let selectedCity
  let matches = []
  let active = -1
  let helpMessage = 'Select a city from the suggestions.'

  function showHelp(message) {
    helpMessage = message
    cityHelp.textContent = t(message)
  }

  function displayCity(city) {
    cityInput.value = `${t(city.city)}, ${t(city.country)}`
    cityHelp.textContent = [city.province && t(city.province), city.timezone].filter(Boolean).join(' · ')
  }

  function closeCities() {
    list.hidden = true
    active = -1
    cityInput.setAttribute('aria-expanded', 'false')
    cityInput.removeAttribute('aria-activedescendant')
  }

  function chooseCity(city) {
    if (!city.timezone) {
      showHelp('Time zone unavailable for this location. Choose another city.')
      return
    }
    selectedCity = city
    displayCity(city)
    closeCities()
    onSelect(city)
  }

  async function searchCities() {
    const query = cityInput.value.trim().normalize()
    closeCities()
    if (query.length < 2) return
    try {
      const needle = query.split(',')[0].trim().toLowerCase()
      if (!needle) return
      const { default: cityMapping } = await loadCities[cityBucket(needle)]()
      if (cityInput.value.trim().normalize() !== query || selectedCity || document.activeElement !== cityInput) return
      matches = cityMapping
        .filter(({ city, city_ascii, aliases = [] }) => [city, city_ascii, ...aliases].some((name) => name?.toLowerCase().startsWith(needle)))
        .sort((a, b) => Number([b.city, t(b.city)].some((name) => name.toLowerCase() === needle)) - Number([a.city, t(a.city)].some((name) => name.toLowerCase() === needle)) || b.pop - a.pop)
        .slice(0, 8)
      list.replaceChildren()
      matches.forEach((city, index) => {
        const option = document.createElement('li')
        option.id = `${list.id}-${index}`
        option.role = 'option'
        option.setAttribute('aria-selected', 'false')
        option.textContent = [...new Set([city.city, city.province, city.country].filter(Boolean).map(t))].join(', ')
        if (!city.timezone) {
          option.setAttribute('aria-disabled', 'true')
          option.textContent += ' · ' + t('Time zone unavailable')
        }
        option.addEventListener('mousedown', (event) => event.preventDefault())
        option.addEventListener('click', () => chooseCity(city))
        list.append(option)
      })
      showHelp(matches.length ? 'Select a city from the suggestions.' : 'No matching city. Try the closest available city. Results use its coordinates.')
      list.hidden = matches.length === 0
      cityInput.setAttribute('aria-expanded', String(!list.hidden))
    } catch {
      showHelp('City search could not load. Try typing the city again.')
    }
  }

  cityInput.addEventListener('input', () => {
    selectedCity = undefined
    onEdit()
    showHelp('Select a city from the suggestions.')
    searchCities()
  })
  cityInput.addEventListener('focus', () => { if (!selectedCity) searchCities() })
  cityInput.addEventListener('blur', closeCities)
  cityInput.addEventListener('keydown', (event) => {
    if (list.hidden) return
    if (event.key === 'Escape') {
      event.preventDefault()
      closeCities()
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault()
      chooseCity(matches[active])
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      active = active < 0 && event.key === 'ArrowUp'
        ? matches.length - 1
        : (active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length
      Array.from(list.children).forEach((option, index) => option.setAttribute('aria-selected', String(index === active)))
      cityInput.setAttribute('aria-activedescendant', list.children[active].id)
      list.children[active].scrollIntoView({ block: 'nearest' })
    }
  })

  function translate() {
    closeCities()
    if (selectedCity) displayCity(selectedCity)
    else showHelp(helpMessage)
  }

  translate()
  return { select: chooseCity, translate, get selected() { return selectedCity } }
}
