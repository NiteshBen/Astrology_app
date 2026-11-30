import { expect, test } from '@playwright/test'

test('email registration, sign-out and returning sign-in', async ({ page }, info) => {
  const email = `tara-${info.project.name}-${Date.now()}@example.test`
  const password = 'Example12345!'
  await page.goto('./account.html')
  await page.getByLabel('Email address').fill(email)
  await expect(page.getByRole('button', { name: 'Try demo account' })).toBeHidden()
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.locator('#account-email')).toHaveText(email)
  await page.reload()
  await expect(page.locator('#account-email')).toHaveText(email)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in with email' }).click()
  await expect(page.locator('#account-email')).toHaveText(email)
})

test('phone verification rejects a wrong code and restores the verified session', async ({ page, request }, info) => {
  const phone = info.project.name.startsWith('desktop') ? '+16505550101' : '+16505550102'
  await page.goto('./account.html')
  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await page.getByLabel('देश कोड सहित मोबाइल नंबर').fill(phone)
  await page.getByRole('button', { name: 'एसएमएस कोड भेजें' }).click()
  const input = page.getByLabel('छह अंकों का एसएमएस कोड')
  await expect(input).toBeVisible()
  const response = await request.get('http://127.0.0.1:9099/emulator/v1/projects/demo-tara-ved/verificationCodes')
  const { verificationCodes } = await response.json()
  const { code } = verificationCodes.findLast(entry => entry.phoneNumber === phone)
  await input.fill(code === '000000' ? '111111' : '000000')
  await page.getByRole('button', { name: 'कोड सत्यापित करें' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await input.fill(code)
  await page.getByRole('button', { name: 'कोड सत्यापित करें' }).click()
  await expect(page.locator('#account-email')).toHaveText(phone)
  await page.reload()
  await expect(page.locator('#account-email')).toHaveText(phone)
  await page.getByRole('button', { name: 'साइन आउट करें' }).click()
  await expect(page.getByLabel('देश कोड सहित मोबाइल नंबर')).toBeVisible()
})

test('password recovery issues a usable reset link without requiring a password', async ({ page, request }, info) => {
  const email = `reset-${info.project.name}-${Date.now()}@example.test`
  await page.goto('./account.html')
  await expect(page.locator('#email')).toBeVisible()
  if (process.env.TARA_TEST_SMS_ENABLED === 'false') await expect(page.locator('#phone-form')).toBeHidden()
  await page.locator('#email').fill(email)
  await page.locator('#password').fill('Temporary123!')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.locator('#email').fill(email)
  await page.getByRole('button', { name: 'Reset password' }).click()
  await expect(page.getByRole('status')).toContainText('check your inbox')
  const api = 'http://127.0.0.1:9099'
  const response = await request.get(api + '/emulator/v1/projects/demo-tara-ved/oobCodes')
  const { oobCodes } = await response.json()
  const code = oobCodes.find(item => item.email === email && item.requestType === 'PASSWORD_RESET')
  expect(code).toBeTruthy()
  const password = 'Recovered123!'
  const reset = await request.post(api + '/identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=demo-api-key', {
    data: { oobCode: code.oobCode, newPassword: password },
  })
  expect(reset.ok()).toBeTruthy()
  await page.locator('#password').fill(password)
  await page.getByRole('button', { name: 'Sign in with email' }).click()
  await expect(page.locator('#account-email')).toHaveText(email)
})
