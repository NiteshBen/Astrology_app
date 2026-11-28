import { expect, test } from '@playwright/test'

test('Google sign-in persists across navigation and sign-out clears the session', async ({ page }, info) => {
  const email = `tara-${info.project.name}@example.test`
  const name = 'Tara Test User'

  await page.goto('./')
  await page.getByRole('link', { name: 'Account' }).click()
  const signIn = page.getByRole('button', { name: 'Continue with Google' })
  await expect(signIn).toBeVisible()
  const popupPromise = page.waitForEvent('popup')
  await signIn.click()
  const popup = await popupPromise
  await expect(popup).toHaveURL(/^http:\/\/127\.0\.0\.1:9099\//)
  // The emulator's inline form handlers run after its external assets.
  await popup.waitForLoadState('domcontentloaded')
  await popup.getByRole('button', { name: 'Add new account' }).click()
  await popup.locator('#email-input').fill(email)
  await popup.locator('#display-name-input').fill(name)
  await popup.getByRole('button', { name: /Sign in with Google/i }).click()

  await expect(page.getByRole('heading', { name: 'Signed in' })).toBeFocused()
  await expect(page.locator('#account-name')).toHaveText(name)
  await expect(page.locator('#account-email')).toHaveText(email)
  await page.reload()
  await expect(page.locator('#account-email')).toHaveText(email)
  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await expect(page.getByRole('heading', { name: 'साइन इन हो गया' })).toBeVisible()

  await page.getByRole('link', { name: 'कुंडली पर जाएं' }).click()
  await expect(page.getByLabel('जन्म तिथि')).toBeVisible()
  await page.getByRole('link', { name: 'खाता' }).click()
  await expect(page.locator('#account-email')).toHaveText(email)
  await page.getByRole('button', { name: 'साइन आउट करें' }).click()
  await expect(page.getByRole('heading', { name: 'साइन इन करें', exact: true })).toBeFocused()
  await expect(page.locator('#account-email')).toBeEmpty()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Google से जारी रखें' })).toBeVisible()
  await expect(page.getByText(email, { exact: true })).toHaveCount(0)
})
