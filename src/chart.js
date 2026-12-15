import { Body, Ecliptic, EclipticGeoMoon, GeoVector, SiderealTime, SunPosition } from 'astronomy-engine'
import { localDayBounds } from './local-day.js'
import { Temporal } from '@js-temporal/polyfill'

export const signs = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
export const glyphs = ['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓']
export const stars = ['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishta','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati']
const rad = Math.PI / 180
const wrap = (degrees) => ((degrees % 360) + 360) % 360

export function birthInstant(date, time, timezone) {
  const local = Temporal.PlainDateTime.from(`${date}T${time}`)
  if (local.year < 1900 || local.year > 2100) {
    throw new Error('Choose a date between 1900 and 2100.')
  }
  try {
    return new Date(local.toZonedDateTime(timezone, { disambiguation: 'reject' }).epochMilliseconds)
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    throw new Error('That local time is missing or repeated because of a clock change. Choose a different time, or use the unknown-time option.')
  }
}

function ascendant(date, city, centuries) {
  const meridian = (SiderealTime(date) * 15 + city.lng) * rad
  const obliquity = (23.4392911 - 0.0130042 * centuries) * rad
  const latitude = city.lat * rad
  const x = Math.sin(meridian) * Math.cos(obliquity) + Math.tan(latitude) * Math.sin(obliquity)
  // Select the eastern intersection: the other intersection is setting.
  const east = Math.cos(obliquity) + Math.tan(latitude) * Math.sin(obliquity) * Math.sin(meridian)
  return wrap(Math.atan2(Math.cos(meridian), -x) / rad + (east < 0 ? 180 : 0))
}

function placement(name, tropical, correction, risingSign) {
  const longitude = wrap(tropical - correction)
  const sign = Math.floor(longitude / 30)
  return { name, longitude, sign, house: risingSign === null ? null : ((sign - risingSign + 12) % 12) + 1 }
}

function julianCenturies(instant) {
  return (instant.getTime() / 86400000 + 2440587.5 - 2451545) / 36525
}

function lahiriOffset(centuries) {
  // Mean Lahiri offset at J2000, with precession over the supported date range.
  return 23.857092 + 1.3969713 * centuries + 0.0003086 * centuries ** 2
}

export function siderealMoon(instant) {
  return wrap(EclipticGeoMoon(instant).lon - lahiriOffset(julianCenturies(instant)))
}

export function calculateChart({ date, time, city }) {
  let instant
  let possibilities = null
  if (time) {
    instant = birthInstant(date, time, city.timezone)
  } else {
    const { day, start, end } = localDayBounds(date, city.timezone)
    const noon = day.toPlainDateTime('12:00').toZonedDateTime(city.timezone)
    instant = new Date(noon.epochMilliseconds)
    if (instant >= end) instant = new Date((start.getTime() + end.getTime()) / 2)
    const first = siderealMoon(start)
    const last = siderealMoon(new Date(end.getTime() - 1))
    const quarterAt = angle => Math.floor(angle / (360 / 108))
    possibilities = []
    for (let q = quarterAt(first); q <= quarterAt(last < first ? last + 360 : last); q++) {
      const part = q % 108
      possibilities.push({ sign: Math.floor(part / 9), star: stars[Math.floor(part / 4)], pada: part % 4 + 1 })
    }
  }
  const centuries = julianCenturies(instant)
  const correction = lahiriOffset(centuries)
  const rising = time ? placement('Ascendant', ascendant(instant, city, centuries), correction, null) : null
  const moonLongitude = EclipticGeoMoon(instant).lon
  const node = 125.04452 - 1934.136261 * centuries + 0.0020708 * centuries ** 2 + centuries ** 3 / 450000
  const bodies = [
    ['Sun', SunPosition(instant).elon],
    ['Moon', moonLongitude],
    ...['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'].map((name) => [name, Ecliptic(GeoVector(Body[name], instant, true)).elon]),
    ['Rahu', node],
    ['Ketu', node + 180],
  ]
  const planets = bodies.map(([name, longitude]) => placement(name, longitude, correction, rising?.sign ?? null))
  const moon = planets[1]
  const quarter = Math.floor(moon.longitude / (360 / 108))
  return { instant, possibilities, rising, moon, nakshatra: stars[Math.floor(quarter / 4)], pada: quarter % 4 + 1, planets }
}

export function degreesInSign(longitude) {
  const arcMinutes = Math.floor((longitude % 30) * 60)
  return `${Math.floor(arcMinutes / 60)}° ${String(arcMinutes % 60).padStart(2, '0')}′`
}
