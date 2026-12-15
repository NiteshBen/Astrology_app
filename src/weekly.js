import { Temporal } from '@js-temporal/polyfill'
import { calculateChart } from './chart.js'
import { localDate } from './panchang.js'

// Sun prompts concern priorities; Mercury prompts concern communication.
const prompts = {
  Sun: [
    'Choose one personal priority for the week.', 'Review the resources you want to protect.',
    'Make time to practise a skill.', 'Choose a small improvement for your home.',
    'Set aside time for a creative project.', 'Simplify one daily routine.',
    'Give a partnership your full attention.', 'Review a responsibility you share with someone.',
    'Make space to study a subject in depth.', 'Choose a milestone for your work.',
    'Reconnect with a group that shares your interests.', 'Leave some time for rest and reflection.',
  ],
  Mercury: [
    'Put a personal goal into your own words.', 'Discuss expectations about a shared expense.',
    'Draft a message you have been meaning to send.', 'Ask someone at home what would make the week easier.',
    'Share a creative idea and ask for feedback.', 'Write down the steps of a recurring task.',
    'Clarify an agreement with a partner.', 'Ask a careful question about a shared commitment.',
    'Compare two perspectives on something you are learning.', 'Clarify the next step with a colleague.',
    'Exchange ideas with a friend or community group.', 'Use a quiet moment to write down your thoughts.',
  ],
}

export function weeklyReading(chart, city, weekOffset = 0, now = new Date()) {
  if (!chart.rising) return null
  const today = Temporal.PlainDate.from(localDate(city.timezone, now))
  const monday = today.subtract({ days: today.dayOfWeek - 1 }).add({ weeks: weekOffset })
  const start = monday.toString()
  const snapshot = calculateChart({ date: start, time: '12:00', city })
  const previousStart = monday.subtract({ weeks: 1 }).toString()
  const previousEnd = monday.subtract({ days: 1 }).toString()
  const previous = calculateChart({ date: previousStart, time: '12:00', city })
  const themes = snapshot.planets.filter(({ name }) => name in prompts).map(({ name, sign }) => {
    const house = (sign - chart.rising.sign + 12) % 12 + 1
    const previousSign = previous.planets.find(planet => planet.name === name).sign
    const previousHouse = (previousSign - chart.rising.sign + 12) % 12 + 1
    return { name, sign, house, previousSign, previousHouse, prompt: prompts[name][house - 1] }
  })
  return { start, previousStart, previousEnd, end: monday.add({ days: 6 }).toString(), themes }
}
