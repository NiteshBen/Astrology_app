// Build city chunks from the pinned dataset. Include each spelling visitors can search.
import cities from 'city-timezones'
import hindi from '../src/hi.js'
import { cityBucket } from '../src/city-bucket.js'

export function cityIndex() {
  const prefix = 'virtual:grahmitr-city-'
  const indexId = prefix + 'index'
  const buckets = new Map()
  for (const { city, city_ascii, country, province, lat, lng, pop, timezone } of cities.cityMapping) {
    const record = { city, city_ascii, country, province, lat, lng, pop, timezone }
    const names = [city, city_ascii, hindi[city]].filter(name => typeof name === 'string' && name)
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
