import hindi from '../src/hi.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calculateChart } from '../src/chart.js'
import { defaultCity } from '../src/panchang.js'
import { weeklyReading } from '../src/weekly.js'

test('week boundaries follow birthplace at New Year and week offsets cross years', () => {
  const now = new Date('2024-01-01T01:00:00Z')
  const natal = { rising: { sign: 11 } }
  const west = { lat: 40.7, lng: -74, timezone: 'America/New_York' }
  assert.equal(weeklyReading(natal, west, 0, now).start, '2023-12-25')
  assert.equal(weeklyReading(natal, west, 1, now).end, '2024-01-07')
  assert.equal(weeklyReading(natal, defaultCity, 0, now).start, '2024-01-01')
})

test('weekly placements match the Monday chart and houses follow each natal ascendant', () => {
  const now = new Date('2024-01-05T12:00:00Z')
  const snapshot = calculateChart({ date: '2024-01-01', time: '12:00', city: defaultCity })
  for (const sign of [0, 6, 11]) {
    const reading = weeklyReading({ rising: { sign } }, defaultCity, 0, now)
    assert.deepEqual(reading.themes.map(t => t.name), ['Sun', 'Mercury'])
    for (const theme of reading.themes) {
      const position = snapshot.planets.find(p => p.name === theme.name)
      assert.equal(theme.sign, position.sign)
      assert.equal(theme.house, (position.sign - sign + 12) % 12 + 1)
      assert.ok(theme.prompt)
    }
  }
  assert.equal(weeklyReading({ rising: null }, defaultCity), null)
})

// Reference longitudes from Swiss Ephemeris (Moshier, sidereal Lahiri), at local Monday noon.
for (const [start, timezone, lat, lng, longitudes] of [
  ['2026-11-30', 'Asia/Kolkata', 28.6, 77.2, [223.817458, 206.756985]],
  ['2024-03-11', 'America/New_York', 40.7, -74, [327.376145, 338.671747]],
  ['2025-01-06', 'Pacific/Auckland', -36.85, 174.76, [261.662101, 242.310897]],
]) {
  test('weekly signs agree with independent reference for ' + timezone, () => {
    const city = { timezone, lat, lng }
    const reading = weeklyReading({ rising: { sign: 3 } }, city, 0, new Date(start + 'T12:00Z'))
    assert.equal(reading.start, start)
    assert.deepEqual(reading.themes.map(theme => theme.sign), longitudes.map(value => Math.floor(value / 30)))
  })
}

test('each planet has a distinct bilingual reflection for every natal house', () => {
  const prompts = new Set()
  for (let sign = 0; sign < 12; sign++) {
    const reading = weeklyReading({ rising: { sign } }, defaultCity, 0, new Date('2026-12-01T12:00Z'))
    for (const { prompt } of reading.themes) {
      assert.match(hindi[prompt], /[\u0900-\u097f]/)
      prompts.add(prompt)
    }
  }
  assert.equal(prompts.size, 24)
})

test('weekly comparisons distinguish repeated and changed placements across months', () => {
  const now = new Date('2026-12-02T10:00Z')
  const natal = { rising: { sign: 3 } }
  const reading = weeklyReading(natal, defaultCity, 0, now)
  assert.equal(reading.previousStart, '2026-11-23')
  assert.equal(reading.previousEnd, '2026-11-29')
  assert.ok(reading.themes.every(theme => theme.previousHouse === theme.house))
  const next = weeklyReading(natal, defaultCity, 1, now)
  assert.deepEqual(next.themes.map(item => item.previousHouse), reading.themes.map(item => item.house))
  assert.ok(next.themes.some(theme => theme.previousHouse !== theme.house))
})
