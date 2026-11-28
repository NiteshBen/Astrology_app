import { birthInstant, siderealMoon, stars } from './chart.js'
import { localDayBounds } from './local-day.js'

export const factors = [
  { name: 'Varna', max: 1, description: 'Compares the traditional classes assigned to the Moon signs. The groom’s class must rank at least as high as the bride’s in this scoring rule.' },
  { name: 'Vashya', max: 2, description: 'Pairs the Moon’s Vashya groups. The first and second halves of Sagittarius and Capricorn can belong to different groups.' },
  { name: 'Tara', max: 3, description: 'Counts from each birth star to the other. Each direction contributes up to 1.5 points.' },
  { name: 'Yoni', max: 4, description: 'Uses the traditional pairing table for the animal symbols assigned to the two birth stars.' },
  { name: 'Graha Maitri', max: 5, description: 'Compares the traditional friendship of the two Moon-sign rulers.' },
  { name: 'Gana', max: 6, description: 'Pairs the birth stars’ traditional temperament groups. The bride and groom order can change the score.' },
  { name: 'Bhakoot', max: 7, description: 'Compares the distance between the Moon signs. The 2–12, 5–9 and 6–8 placements score zero under this rule.' },
  { name: 'Nadi', max: 8, description: 'Compares the Nadi groups of the birth stars. Different groups score eight points and the same group scores zero.' },
]
export const maxScore = factors.reduce((sum, factor) => sum + factor.max, 0)

const varnaRank = [2, 1, 0, 3] // Fire, earth, air, water.
const signRulers = [2, 5, 3, 1, 0, 3, 5, 2, 4, 6, 6, 4] // Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn.
const ganaGroup = [0,1,2,1,0,1,0,0,2,2,1,1,0,2,0,2,0,2,2,1,1,0,2,2,1,1,0]
const yoniGroup = [0,1,2,3,3,4,5,2,5,6,6,7,8,9,8,9,10,10,4,11,12,11,13,0,13,7,1]
const taraExceptions = [3, 5, 7]
const nadiCycle = [0, 1, 2, 2, 1, 0]
const varnas = ['Shudra', 'Vaishya', 'Kshatriya', 'Brahmin']
const vashyaGroups = ['Chatushpada', 'Manava', 'Jalachara', 'Vanachara', 'Keeta']
const yoniAnimals = ['Horse','Elephant','Sheep','Serpent','Dog','Cat','Rat','Cow','Buffalo','Tiger','Deer','Monkey','Mongoose','Lion']
const rulers = ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn']
const ganas = ['Deva','Manushya','Rakshasa']
const nadis = ['Adi','Madhya','Antya']

// Pairing tables. Rows are the bride and columns are the groom.
const vashyaPoints = [[2,.5,1,0,2],[.5,2,0,0,0],[1,0,2,2,2],[0,0,2,2,0],[1,0,1,0,2]]
const ganaPoints = [[6,6,0],[5,6,0],[1,0,6]]
const maitriPoints = [
  [5,5,5,4,5,0,0], [5,5,4,1,4,.5,.5], [5,4,5,.5,5,3,.5],
  [4,1,.5,5,.5,5,4], [5,4,5,.5,5,.5,3], [0,.5,3,5,.5,5,5], [0,.5,.5,4,3,5,5],
]
// Horse, elephant, sheep, serpent, dog, cat, rat, cow, buffalo, tiger, deer, monkey, mongoose, lion.
const yoniPoints = [
  [4,2,2,3,2,2,2,1,0,1,1,3,2,1], [2,4,3,3,2,2,2,2,3,1,2,3,2,0],
  [2,3,4,2,1,2,1,3,3,1,2,0,3,1], [3,3,2,4,2,1,1,1,1,2,2,2,0,2],
  [2,2,1,2,4,2,1,2,2,1,0,2,1,1], [2,2,2,1,2,4,0,2,2,1,3,3,2,1],
  [2,2,1,1,1,0,4,2,2,2,2,2,1,2], [1,2,3,1,2,2,2,4,3,0,3,2,2,1],
  [0,3,3,1,2,2,2,3,4,1,2,2,2,1], [1,1,1,2,1,1,2,0,1,4,1,1,2,1],
  [1,2,2,2,0,3,2,3,2,1,4,2,2,1], [3,3,0,2,2,3,2,2,2,1,2,4,3,2],
  [2,2,3,0,1,2,1,2,2,2,2,3,4,2], [1,0,1,2,1,1,2,1,1,1,1,2,2,4],
]

function lunarProfile(longitude) {
  const sign = Math.floor(longitude / 30)
  const star = Math.floor(longitude / (360 / 27))
  const secondHalf = longitude % 30 >= 15
  const vashya = [0, 0, 1, 2, 3, 1, 1, 4, secondHalf ? 0 : 1, secondHalf ? 2 : 0, 1, 2][sign]
  return { sign, star, nakshatra: stars[star], vashya }
}

function starCount(from, to) {
  return (to - from + 27) % 27 + 1
}

function taraPoints(from, to) {
  return taraExceptions.includes(starCount(from, to) % 9) ? 0 : 1.5
}

function scoreBasis(groom, bride) {
  const pair = (label) => [label(groom), label(bride)]
  return [
    pair(({ sign }) => varnas[varnaRank[sign % 4]]),
    pair(({ vashya }) => vashyaGroups[vashya]),
    [starCount(groom.star, bride.star), starCount(bride.star, groom.star)],
    pair(({ star }) => yoniAnimals[yoniGroup[star]]),
    pair(({ sign }) => rulers[signRulers[sign]]),
    pair(({ star }) => ganas[ganaGroup[star]]),
    [(bride.sign - groom.sign + 12) % 12 + 1, (groom.sign - bride.sign + 12) % 12 + 1],
    pair(({ star }) => nadis[nadiCycle[star % 6]]),
  ]
}

export function scoreLunarPositions(groom, bride) {
  return scoreProfiles(lunarProfile(groom), lunarProfile(bride))
}

function scoreProfiles(groom, bride) {
  const distance = Math.abs(groom.sign - bride.sign)
  const signGap = Math.min(distance, 12 - distance)
  return [
    Number(varnaRank[groom.sign % 4] >= varnaRank[bride.sign % 4]),
    vashyaPoints[bride.vashya][groom.vashya],
    taraPoints(bride.star, groom.star) + taraPoints(groom.star, bride.star),
    yoniPoints[yoniGroup[bride.star]][yoniGroup[groom.star]],
    maitriPoints[signRulers[bride.sign]][signRulers[groom.sign]],
    ganaPoints[ganaGroup[bride.star]][ganaGroup[groom.star]],
    [1, 4, 5].includes(signGap) ? 0 : 7,
    nadiCycle[groom.star % 6] === nadiCycle[bride.star % 6] ? 0 : 8,
  ]
}

const scoringBoundaries = [
  ...Array.from({ length: 27 }, (_, index) => index * (360 / 27)),
  ...Array.from({ length: 12 }, (_, index) => index * 30),
  255, 285,
]

function possibleProfiles({ date, time, city }) {
  if (time) return [lunarProfile(siderealMoon(birthInstant(date, time, city.timezone)))]

  const { start, end } = localDayBounds(date, city.timezone)
  const first = siderealMoon(start)
  const last = siderealMoon(new Date(end.getTime() - 1))
  // Geocentric lunar longitude moves forward throughout a civil day.
  const arcEnd = last < first ? last + 360 : last
  const breakpoints = [...new Set(scoringBoundaries.flatMap((angle) => [angle, angle + 360]))]
    .filter((angle) => angle > first && angle < arcEnd)
    .sort((a, b) => a - b)
  const edges = [first, ...breakpoints, arcEnd]
  const profiles = [
    lunarProfile(first),
    ...edges.slice(1).map((edge, index) => lunarProfile(((edge + edges[index]) / 2) % 360)),
    lunarProfile(last),
  ]
  return [...new Map(profiles.map((profile) => [
    `${profile.sign}:${profile.star}:${profile.vashya}`, profile,
  ])).values()]
}

function range(values) {
  return { min: Math.min(...values), max: Math.max(...values) }
}

export function calculateMatch(groom, bride) {
  const groomProfiles = possibleProfiles(groom)
  const brideProfiles = possibleProfiles(bride)
  const outcomes = groomProfiles.flatMap((a) => brideProfiles.map((b) => ({
    points: scoreProfiles(a, b),
    basis: scoreBasis(a, b),
  })))

  return {
    groomProfiles,
    brideProfiles,
    total: range(outcomes.map(({ points }) => points.reduce((sum, value) => sum + value, 0))),
    scores: factors.map((factor, index) => ({
      ...factor,
      points: range(outcomes.map(({ points }) => points[index])),
      basis: [...new Map(outcomes.map(({ basis }) => [basis[index].join(':'), basis[index]])).values()],
    })),
  }
}
