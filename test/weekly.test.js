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
