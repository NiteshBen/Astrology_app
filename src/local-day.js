import { Temporal } from '@js-temporal/polyfill'

export function localDayBounds(date, timezone) {
  const day = Temporal.PlainDate.from(date)
  if (day.year < 1900 || day.year > 2100) throw new Error('Choose a date between 1900 and 2100.')
  const localDay = day.toZonedDateTime(timezone)
  if (!localDay.toPlainDate().equals(day)) throw new Error('That local date was skipped due to a time-zone change.')
  const start = new Date(localDay.epochMilliseconds)
  const end = new Date(day.add({ days: 1 }).toZonedDateTime(timezone).epochMilliseconds)
  return { day, start, end }
}
