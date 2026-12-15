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

test('private profiles can be created, reopened, updated and deleted', async ({page}, info) => {
  const email = `profile-${info.project.name}-${Date.now()}@example.test`
  await page.goto('./account.html')
  await page.locator('#email').fill(email)
  await page.locator('#password').fill('Example12345!')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByRole('link', { name: 'Manage saved profiles' }).click()
  await page.locator('#birth-date').fill('1990-06-15')
  await page.locator('#birth-time').fill('09:00')
  await page.locator('#birth-city').fill('Bangalore')
  await page.getByRole('option').first().click()
  await page.locator('#birth-form button[type=submit]').click()
  await page.locator('#profile-name').fill('Example chart')
  await page.locator('#profile-save').click()
  await expect(page.locator('#profile-status')).toHaveText('Profile saved.')
  await page.reload()
  await page.locator('#profile-select').selectOption({label:'Example chart'})
  await page.locator('#profile-open').click()
  await expect(page.locator('#birth-time')).toHaveValue('09:00')
  await page.locator('#unknown-time').check()
  await page.locator('#birth-form button[type=submit]').click()
  await page.locator('#profile-name').fill('Revised chart')
  await page.locator('#profile-update').click()
  await expect(page.locator('#profile-status')).toHaveText('Profile saved.')
  await page.reload()
  await page.locator('#profile-select').selectOption({label:'Revised chart'})
  await page.locator('#profile-open').click()
  await expect(page.locator('#unknown-time')).toBeChecked()
  page.once('dialog', dialog => dialog.dismiss())
  await page.locator('#profile-delete').click()
  await expect(page.locator('#profile-select option')).toHaveCount(2)
  page.once('dialog', dialog => dialog.accept())
  await page.locator('#profile-delete').click()
  await expect(page.locator('#profile-select option')).toHaveCount(1)
  await expect(page.locator('#result')).toBeHidden()
})

test('Firestore profile rules isolate two synthetic users and signed-out visitors', async ({request}) => {
  const register = async prefix => {
    const response = await request.post('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key', {
      data: {email:`${prefix}-${Date.now()}@example.test`, password:'Example12345!', returnSecureToken:true},
    })
    expect(response.ok()).toBeTruthy()
    return response.json()
  }
  const owner = await register('owner')
  const other = await register('other')
  const url = `http://127.0.0.1:8080/v1/projects/demo-tara-ved/databases/(default)/documents/users/${owner.localId}/profiles/example`
  const headers = user => ({Authorization:'Bearer ' + user.idToken})
  const stringValue = value => ({stringValue:value})
  const data = {fields:{
    name:stringValue('Synthetic'), date:stringValue('1990-01-01'), time:{nullValue:null},
    convention:stringValue('lahiri-mean-whole-sign-v1'), revision:{integerValue:'1'},
    city:{mapValue:{fields:{city:stringValue('Delhi'), country:stringValue('India'), province:stringValue('Delhi'),
      lat:{doubleValue:28.6}, lng:{doubleValue:77.2}, timezone:stringValue('Asia/Kolkata')}}},
  }}
  expect((await request.patch(url,{headers:headers(owner),data})).status()).toBe(200)
  expect((await request.get(url,{headers:headers(owner)})).status()).toBe(200)
  expect((await request.get(url,{headers:headers(other)})).status()).toBe(403)
  expect((await request.get(url)).status()).toBe(403)
  expect((await request.delete(url,{headers:headers(other)})).status()).toBe(403)
  expect((await request.delete(url,{headers:headers(owner)})).ok()).toBeTruthy()
})
