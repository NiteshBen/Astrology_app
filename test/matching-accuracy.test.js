import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { birthInstant, siderealMoon } from '../src/chart.js'
import { localDayBounds } from '../src/local-day.js'
import { calculateMatch } from '../src/matching.js'

const reference = JSON.parse(readFileSync(new URL('./matching-accuracy-reference.json', import.meta.url)))
const birth = ({ timezone, ...details }) => ({ ...details, city: { timezone } })
const asRange = ([min, max]) => ({ min, max })
const angularOffset = (value, target) => ((value - target + 540) % 360) - 180

function checkMoon({ date, time, timezone }, expected) {
  const longitude = siderealMoon(birthInstant(date, time, timezone))
  const difference = Math.abs(angularOffset(longitude, expected))
  assert.ok(difference < 0.01, `Moon differed by ${difference}° for ${date} ${time} ${timezone}`)
  return longitude
}

function checkExact(groom, bride, points) {
  const result = calculateMatch(birth(groom), birth(bride))
  assert.deepEqual(result.scores.map((factor) => factor.points), points.map((point) => asRange([point, point])))
  const total = points.reduce((sum, point) => sum + point, 0)
  assert.deepEqual(result.total, { min: total, max: total })
}

for (const { label, groom, bride, moon, points } of reference.exact) {
  test(`Swiss Ephemeris and all eight match scores agree for ${label}`, () => {
    checkMoon(groom, moon[0])
    checkMoon(bride, moon[1])
    checkExact(groom, bride, points)
  })
}

for (const { label, threshold, before, after, bride, longitudes, points } of reference.boundaries) {
  test(`correct Moon classification and scores on both sides of the ${label}`, () => {
    assert.ok(angularOffset(checkMoon(before, longitudes[0]), threshold) < 0)
    assert.ok(angularOffset(checkMoon(after, longitudes[1]), threshold) > 0)
    checkExact(before, bride, points[0])
    checkExact(after, bride, points[1])
  })
}

function verifyDayLength({ date, timezone }, hours) {
  if (hours === null) return
  const { start, end } = localDayBounds(date, timezone)
  assert.equal((end - start) / 3600000, hours)
}

function placementKeys(profiles) {
  return profiles.map(({ sign, star, vashya }) => [sign, star, vashya])
}

for (const fixture of reference.ranges) {
  test(`unknown-time placement and score ranges agree for ${fixture.label}`, () => {
    const { groom, bride, groomHours, brideHours, groomPlacements, bridePlacements, total, factors } = fixture
    verifyDayLength(groom, groomHours)
    verifyDayLength(bride, brideHours)

    const result = calculateMatch(birth(groom), birth(bride))
    assert.deepEqual(placementKeys(result.groomProfiles), groomPlacements)
    assert.deepEqual(placementKeys(result.brideProfiles), bridePlacements)
    assert.deepEqual(result.total, asRange(total))
    assert.deepEqual(result.scores.map((factor) => factor.points), factors.map(asRange))
  })
}
