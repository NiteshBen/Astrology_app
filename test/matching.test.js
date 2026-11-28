import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { calculateMatch, factors, maxScore, scoreLunarPositions } from '../src/matching.js'
import { birthInstant, siderealMoon } from '../src/chart.js'

const fixtures = JSON.parse(readFileSync(new URL('./ashtakoota-reference.json', import.meta.url)))
const city = { timezone: 'Asia/Kolkata' }
const groom = { date: '1990-06-15', time: '09:00', city }
const bride = { date: '1992-08-21', time: '09:00', city }

test('matches the reference scores and caps each factor at its share of 36', () => {
  assert.equal(maxScore, 36)
  for (const { groom, bride, points } of fixtures) {
    assert.deepEqual(scoreLunarPositions(groom, bride), points, `${groom}° and ${bride}°`)
    points.forEach((value, index) => assert.ok(value >= 0 && value <= factors[index].max))
  }
})

test('uses the same sidereal Moon as the Kundli calculator and respects role order', () => {
  // Swiss Ephemeris Moshier positions with the Lahiri sidereal setting.
  const expected = [316.92044, 31.28492]
  for (const [index, person] of [groom, bride].entries()) {
    const longitude = siderealMoon(birthInstant(person.date, person.time, person.city.timezone))
    assert.ok(Math.abs(longitude - expected[index]) < .01)
  }
  assert.deepEqual(calculateMatch(groom, bride).total, { min: 30, max: 30 })
  assert.deepEqual(calculateMatch(bride, groom).total, { min: 31, max: 31 })
})

test('unknown time reports correlated total and individual factor ranges', () => {
  const result = calculateMatch({ ...groom, time: null }, { ...bride, time: null })
  assert.deepEqual(result.total, { min: 18.5, max: 30 })
  assert.deepEqual(result.scores.filter(({ points }) => points.min !== points.max).map(({ name }) => name),
    ['Yoni', 'Graha Maitri', 'Gana'])
  assert.deepEqual(result.groomProfiles.map(({ nakshatra }) => nakshatra), ['Shatabhisha', 'Purva Bhadrapada'])
  assert.equal(result.brideProfiles.length, 3)
})

test('unknown time catches a zodiac rollover and Vashya half-sign boundary', () => {
  const rollover = calculateMatch({ date: '2024-04-09', time: null, city }, bride)
  assert.deepEqual(rollover.groomProfiles.map(({ sign }) => sign), [11, 0])
  const halfSign = calculateMatch({ date: '2024-01-10', time: null, city }, bride)
  assert.deepEqual(halfSign.groomProfiles.map(({ vashya }) => vashya), [1, 1, 0])
  assert.deepEqual(halfSign.scores[1].points, { min: .5, max: 2 })
})

test('rejects skipped and ambiguous birth times and skipped local dates', () => {
  const newYork = { timezone: 'America/New_York' }
  assert.throws(() => calculateMatch({ date: '2024-03-10', time: '02:30', city: newYork }, bride), /missing or repeated/)
  assert.throws(() => calculateMatch({ date: '2024-11-03', time: '01:30', city: newYork }, bride), /missing or repeated/)
  assert.throws(() => calculateMatch({ date: '2011-12-30', time: null, city: { timezone: 'Pacific/Apia' } }, bride), /skipped/)
})
