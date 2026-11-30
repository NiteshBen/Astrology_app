import { expect, test } from '@playwright/test'

const grahas = ['☉Sun', '☽Moon', '♂Mars', '☿Mercury', '♃Jupiter', '♀Venus', '♄Saturn', '☊Rahu', '☋Ketu']
const hindiGrahas = ['☉सूर्य', '☽चंद्रमा', '♂मंगल', '☿बुध', '♃बृहस्पति', '♀शुक्र', '♄शनि', '☊राहु', '☋केतु']

async function chooseCity(page, search, option, keyboard = false) {
  const input = page.getByRole('combobox')
  await input.fill(search)
  const match = page.getByRole('option', { name: option, exact: true })
  await expect(match).toBeVisible()
  if (keyboard) {
    await input.press('ArrowDown')
    await expect(match).toHaveAttribute('aria-selected', 'true')
    await input.press('Enter')
  } else {
    await match.click()
  }
}

async function expectPageFits(page) {
  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )).toBeLessThanOrEqual(0)
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2024-03-10T02:00:00Z'))
})

test('Kundli validates inputs and renders a complete birth chart', async ({ page, isMobile }) => {
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await page.goto('./')
  await expect(page).toHaveTitle('Grahmitr — Vedic Birth Chart')
  await page.getByRole('link', { name: 'Create my Kundli' }).click()
  const submit = page.getByRole('button', { name: 'Generate birth chart' })
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Enter your birth date.')
  await page.getByLabel('Birth date').fill('1899-12-31')
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Choose a birth date from 1900 through today.')
  await page.getByLabel('Birth date').fill('1990-06-15')
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Enter your birth time or select the unknown-time option.')
  await page.getByLabel('Birth time', { exact: true }).fill('09:00')
  await page.getByRole('combobox').fill('NoSuchCity')
  await expect(page.getByText('No matching city.', { exact: false })).toBeVisible()
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Select a birthplace from the suggestions to continue.')
  await chooseCity(page, 'New Delhi', 'New Delhi, Delhi, India', !isMobile)
  await submit.click()
  await expect(page.getByRole('heading', { name: 'Your birth chart', exact: true })).toBeFocused()
  await expect(page.locator('.summaries')).toHaveText(/Cancer[\s\S]*Aquarius[\s\S]*Shatabhisha/)
  await expect(page.locator('tbody .graha-label')).toHaveText(grahas)
  await expect(page.locator('.chart-grid .graha-label')).toHaveCount(9)
  for (const graha of grahas) {
    await expect(page.locator('.chart-grid .graha-label').filter({ hasText: graha })).toHaveCount(1)
  }
  await expect(page.getByRole('columnheader', { name: 'House' })).toBeVisible()
  expect(await page.evaluate(async () => (await document.fonts.load('16px "Graha Symbols"')).length)).toBeGreaterThan(0)
  await expectPageFits(page)
  expect(pageErrors).toEqual([])
})

test('unknown birth time omits houses and leaves birth data out of browser storage', async ({ page }) => {
  await page.goto('./')
  await page.getByLabel('Birth date').fill('1990-06-15')
  const unknown = page.getByLabel("I don't know my birth time")
  await unknown.check()
  await expect(page.getByLabel('Birth time', { exact: true })).toBeDisabled()
  await chooseCity(page, 'New Delhi', 'New Delhi, Delhi, India')
  await page.getByRole('button', { name: 'Generate birth chart' }).click()
  await expect(page.getByText(/Birth time is unknown\. This chart uses local noon/)).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'House' })).toHaveCount(0)
  await expect(page.locator('tbody tr')).toHaveCount(9)
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0])
  await unknown.uncheck()
  await expect(page.getByLabel('Birth time', { exact: true })).toBeEnabled()
  await expect(page.getByRole('heading', { name: 'Your birth chart', exact: true })).toHaveCount(0)
})

test('Panchang follows the city clock and keeps a manually selected date', async ({ page, isMobile }) => {
  await page.goto('./')
  await page.getByRole('link', { name: /^Today/ }).click()
  const date = page.getByLabel('Local date')
  await expect(date).toHaveValue('2024-03-10')
  await expect(page.getByText('Current tithi', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sunrise & sunset' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Rahu Kaal' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Favourable windows' })).toBeVisible()
  await chooseCity(page, 'New York', 'New York, United States of America', !isMobile)
  await expect(date).toHaveValue('2024-03-09')
  await page.getByRole('button', { name: 'Next day' }).click()
  await expect(date).toHaveValue('2024-03-10')
  await expect(page.locator('.transition-list time')).toBeVisible()
  await expect(page.getByText('Current tithi', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Previous day' }).click()
  await expect(date).toHaveValue('2024-03-09')
  await date.fill('2024-03-13')
  await expect(page.getByText('Omitted on Wednesday', { exact: true })).toBeVisible()
  await chooseCity(page, 'Sydney', 'Sydney, New South Wales, Australia')
  await expect(date).toHaveValue('2024-03-13')
  await expect(page.locator('#panchang-location')).toContainText('Australia/Sydney')
  await page.getByRole('button', { name: 'Today', exact: true }).click()
  await expect(date).toHaveValue('2024-03-10')
  await expectPageFits(page)
  await page.getByRole('link', { name: 'Create Kundli', exact: false }).click()
  await expect(page.getByRole('heading', { name: 'Create your birth chart' })).toBeVisible()
})

test('Hindi and English preserve chart and Panchang state and persist across pages', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
  await page.getByRole('button', { name: 'जन्म कुंडली बनाएं', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('अपनी जन्म तिथि दर्ज करें।')
  await page.getByLabel('जन्म तिथि').fill('1990-06-15')
  await page.getByLabel('जन्म समय', { exact: true }).fill('09:00')
  await chooseCity(page, 'नई दिल्ली', 'नई दिल्ली, दिल्ली, भारत')
  await page.getByRole('button', { name: 'जन्म कुंडली बनाएं', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'आपकी जन्म कुंडली', exact: true })).toBeVisible()
  await expect(page.locator('tbody .graha-label')).toHaveText(hindiGrahas)
  await expectPageFits(page)
  await page.getByRole('button', { name: 'English' }).click()
  await expect(page.getByRole('heading', { name: 'Your birth chart', exact: true })).toBeVisible()
  await expect(page.getByLabel('Birth date')).toHaveValue('1990-06-15')
  await expect(page.getByLabel('Birth time', { exact: true })).toHaveValue('09:00')
  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await page.getByRole('link', { name: /^आज/ }).click()
  await expect(page.getByRole('heading', { name: 'राहु काल' })).toBeVisible()
  await page.getByLabel('स्थानीय तारीख').fill('2026-11-27')
  await expect(page.locator('.transition-list time')).toBeVisible()
  await page.getByRole('button', { name: 'English' }).click()
  await expect(page.getByLabel('Local date')).toHaveValue('2026-11-27')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { name: 'Rahu Kaal' })).toBeVisible()
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['tara-ved-language'])
  await expectPageFits(page)
})

test('Kundli Matching shows factor points, translated results, and unknown-time ranges', async ({ page, isMobile }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Matching', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Kundli Matching', exact: true })).toBeVisible()
  const groom = page.getByRole('group', { name: 'Groom', exact: true })
  const bride = page.getByRole('group', { name: 'Bride', exact: true })
  const submit = page.getByRole('button', { name: 'Compare birth charts' })
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Groom: Enter your birth date.')

  for (const [group, date] of [[groom, '1990-06-15'], [bride, '1992-08-21']]) {
    await group.getByLabel('Birth date').fill(date)
    await group.getByLabel('Birth time', { exact: true }).fill('09:00')
    await chooseCity(group, 'New Delhi', 'New Delhi, Delhi, India', !isMobile)
  }

  await submit.click()
  await expect(page.getByRole('heading', { name: 'Matching result' })).toBeFocused()
  await expect(page.locator('.score-number')).toHaveText('30 / 36')
  await expect(page.locator('.match-factors strong')).toHaveText([
    '0 / 1', '0.5 / 2', '1.5 / 3', '2 / 4', '5 / 5', '6 / 6', '7 / 7', '8 / 8',
  ])
  await expect(page.locator('.match-summary')).toContainText('Aquarius · Shatabhisha')
  await expect(page.locator('.match-summary')).toContainText('Taurus · Krittika')
  await expectPageFits(page)

  await groom.getByLabel("I don't know my birth time").check()
  await expect(groom.getByLabel('Birth time', { exact: true })).toBeDisabled()
  await expect(page.getByRole('heading', { name: 'Matching result' })).toHaveCount(0)
  await submit.click()
  await expect(page.locator('.score-number')).toHaveText('23–30 / 36')
  await expect(page.locator('.factor-variable')).toHaveCount(2)

  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await expect(page.getByRole('heading', { name: 'मिलान का परिणाम' })).toBeVisible()
  await expect(page.locator('.score-number')).toHaveText('23–30 / 36')
  await expect(page.getByRole('heading', { name: 'ग्रह मैत्री' })).toBeVisible()
  await expect(page.locator('.match-summary')).toContainText('कुंभ · पूर्व भाद्रपद')
  await expect(page.getByRole('group', { name: 'वधू', exact: true }).getByLabel('जन्म तिथि')).toHaveValue('1992-08-21')
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['tara-ved-language'])
  await expectPageFits(page)
})

test('the account page is bilingual and public tools stay available to guests', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Account' }).click()
  await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true }).or(
    page.getByRole('heading', { name: 'Sign-in is unavailable' }).or(page.getByRole('heading', { name: 'Try a demo account' })),
  )).toBeVisible()
  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await expect(page.getByRole('heading', { name: 'आपका खाता' })).toBeVisible()
  await expectPageFits(page)
  await page.getByRole('link', { name: 'कुंडली पर जाएं' }).click()
  await expect(page.getByLabel('जन्म तिथि')).toBeVisible()
})
test('Kundli validates today in the selected birthplace across midnight', async ({ page }) => {
  await page.goto('./')
  const date = page.getByLabel('Birth date')
  await date.fill('2024-03-10')
  await page.getByLabel("I don't know my birth time").check()
  await chooseCity(page, 'New York', 'New York, United States of America')
  await expect(date).toHaveAttribute('max', '2024-03-09')
  await page.getByRole('button', { name: 'Generate birth chart' }).click()
  await expect(page.getByRole('alert')).toHaveText('Choose a birth date from 1900 through today.')
  await chooseCity(page, 'New Delhi', 'New Delhi, Delhi, India')
  await expect(date).toHaveAttribute('max', '2024-03-10')
  await page.getByRole('button', { name: 'Generate birth chart' }).click()
  await expect(page.getByRole('heading', { name: 'Your birth chart', exact: true })).toBeVisible()
})

test('demo profile opens its Kundli in Hindi and signs out of this tab', async ({ page, context }) => {
  await page.goto('./account.html')
  const enter = page.getByRole('button', { name: 'Try demo account' })
  await expect(page.locator('.account-card')).toHaveAttribute('aria-busy', 'false')
  if (await page.locator('#account-guest').isVisible()) {
    await expect(enter).toBeHidden()
    return
  }
  await enter.click()
  await expect(page.getByRole('heading', { name: 'Demo account' })).toBeFocused()
  const other = await context.newPage()
  await other.goto('./account.html')
  await expect(other.getByRole('button', { name: 'Try demo account' })).toBeVisible()
  await other.close()
  await page.reload()
  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await page.getByRole('link', { name: 'नमूना कुंडली खोलें' }).click()
  await expect(page.locator('#birth-summary')).toContainText('Asia/Kolkata')
  await expect(page.locator('#birth-date')).toHaveValue('1990-06-15')
  await expect(page.locator('#birth-time')).toHaveValue('09:00')
  await expect(page.locator('tbody tr')).toHaveCount(9)
  await page.getByRole('link', { name: 'खाता' }).click()
  await page.getByRole('button', { name: 'साइन आउट करें' }).click()
  await page.goto('./?profile=demo')
  await expect(page.locator('#birth-date')).toHaveValue('')
  await expect(page.locator('#result')).toBeHidden()
})
