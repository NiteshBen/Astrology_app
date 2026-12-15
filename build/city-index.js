// Build city chunks from the pinned dataset. Include each spelling visitors can search.
import cities from 'city-timezones'
import hindi from '../src/hi.js'
import { cityBucket } from '../src/city-bucket.js'

const alternateNames = {
  Bengaluru: ['Bangalore', 'बैंगलोर'], Gurugram: ['Gurgaon', 'गुड़गाँव'],
  Mumbai: ['Bombay', 'बंबई'], Kolkata: ['Calcutta', 'कलकत्ता'], Chennai: ['Madras', 'मद्रास'],
  Prayagraj: ['Allahabad', 'इलाहाबाद'], Varanasi: ['Banaras', 'Benares', 'बनारस'],
  Kochi: ['Cochin'], Mysuru: ['Mysore'], Vadodara: ['Baroda'], Simla: ['Shimla'],
  Jullundur: ['Jalandhar'], 'Dehra Dun': ['Dehradun'], Haora: ['Howrah'],
  Pondicherry: ['Puducherry'], 'Sri Vijaya Puram': ['Port Blair'],
}

export function cityIndex() {
  const prefix = 'virtual:grahmitr-city-'
  const indexId = prefix + 'index'
  const buckets = new Map()
  const validZones = new Set()
  for (const { city, city_ascii, country, province, lat, lng, pop, timezone } of cities.cityMapping) {
    const record = { city, city_ascii, country, province, lat, lng, pop, timezone }
    if (timezone && !validZones.has(timezone)) {
      new Intl.DateTimeFormat('en', { timeZone: timezone })
      validZones.add(timezone)
    }
    const aliases = [hindi[city], ...(country === 'India' ? alternateNames[city] ?? [] : [])].filter(Boolean)
    if (aliases.length) record.aliases = aliases
    const names = [city, city_ascii, ...aliases].filter(name => typeof name === 'string' && name)
    for (const key of new Set(names.map(cityBucket))) {
      if (!buckets.has(key)) buckets.set(key, [])
      buckets.get(key).push(record)
    }
  }
  return {
    name: 'grahmitr-city-index',
    resolveId(id) {
      if (id.startsWith(prefix)) return '\0' + id
    },
    load(id) {
      if (id === '\0' + indexId) {
        const entries = Array.from(buckets.keys(), key =>
          `${JSON.stringify(key)}: () => import(${JSON.stringify(prefix + key)})`)
        return `export default {${entries.join(',')}}`
      }
      if (id.startsWith('\0' + prefix)) {
        return 'export default ' + JSON.stringify(buckets.get(id.slice(prefix.length + 1)))
      }
    },
  }
}
