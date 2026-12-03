import { test } from 'node:test'
import assert from 'node:assert/strict'
import Stripe from 'stripe'
import { Orders, samples } from '../reports/orders.js'
import { acceptEvent, stripeSandbox } from '../reports/stripe.js'

test('checkout retries share one receipt, settle once, and isolate report ownership', () => {
  const orders = new Orders(':memory:')
  const row = orders.create('first', 'request', 'ravi', samples.get('ravi'))
  assert.equal(orders.create('first', 'request', 'ravi', samples.get('ravi')).id, row.id)
  assert.throws(() => orders.create('first', 'request', 'asha', samples.get('asha')))
  assert.equal(orders.find('second', row.id), undefined)
  orders.bind(row.id, 'cs_test_1')
  const event = { livemode: false, type: 'checkout.session.completed', data: { object: {
    id: 'cs_test_1', client_reference_id: row.id, object: 'checkout.session', mode: 'payment',
    currency: 'inr', amount_total: 19900, payment_status: 'paid',
  } } }
  const secret = 'whsec_fixture'
  const provider = stripeSandbox('sk_test_fixture', secret)
  const payload = JSON.stringify(event)
  const header = Stripe.webhooks.generateTestHeaderString({ payload, secret })
  assert.throws(() => provider.verify(payload + ' ', header))
  for (const overrides of [{ amount_total: 100 }, { currency: 'usd' }, { id: 'unrelated' }, { payment_status: 'unpaid' }]) {
    acceptEvent(orders, { ...event, data: { object: { ...event.data.object, ...overrides } } })
    assert.equal(orders.find('first', row.id).payment, 'pending')
  }
  acceptEvent(orders, provider.verify(payload, header))
  acceptEvent(orders, event)
  acceptEvent(orders, { ...event, type: 'checkout.session.expired' })
  assert.deepEqual(orders.list('second'), [])
  const receipt = orders.list('first')[0]
  assert.equal(receipt.payment, 'paid')
  assert.equal(receipt.delivery, 'ready')
  assert.ok(JSON.parse(row.facts).nakshatra)
  orders.db.close()
})

test('a restored review database retains receipts, access boundaries and unfinished delivery', async t => {
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'report-restore-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const original = new Orders(join(dir, 'original.db'))
  const order = original.create('first', 'request', 'asha', samples.get('asha'))
  original.bind(order.id, 'cs_fixture')
  original.settle(order.id, 'cs_fixture', 'paid')
  original.support('first', order.id)
  const backup = join(dir, 'backup.db')
  original.db.prepare('VACUUM INTO ?').run(backup)
  original.db.close()
  const restored = new Orders(backup)
  assert.equal(restored.find('second', order.id), undefined)
  assert.equal(restored.find('first', order.id).delivery, 'preparing')
  restored.deliver(order.id, true)
  const receipt = restored.list('first')[0]
  assert.equal(receipt.payment, 'paid')
  assert.equal(receipt.support, 1)
  assert.equal(receipt.delivery, 'ready')
  restored.db.close()
})

test('Stripe test checkout submits one INR item and a stable provider idempotency key', async () => {
  const calls = []
  const transport = Stripe.createFetchHttpClient(async (url, init) => {
    calls.push({ url, init })
    return new Response(JSON.stringify({ id: 'cs_test_checkout', url: 'https://example.test/checkout' }), {
      headers: { 'Content-Type': 'application/json', 'Request-Id': 'req_fixture' },
    })
  })
  assert.throws(() => stripeSandbox('fixture', 'whsec_fixture', transport))
  const provider = stripeSandbox('sk_test_fixture', 'whsec_fixture', transport)
  const target = 'http://127.0.0.1:4326/Astrology_app/reports.html'
  for (let attempt = 0; attempt < 2; attempt++) {
    assert.equal((await provider.checkout({ id: 'example-order' }, target)).id, 'cs_test_checkout')
  }
  for (const { url, init } of calls) {
    assert.equal(new URL(url).pathname, '/v1/checkout/sessions')
    assert.equal(new Headers(init.headers).get('Idempotency-Key'), 'example-order')
    const data = new URLSearchParams(init.body)
    assert.equal(data.get('line_items[0][price_data][unit_amount]'), '19900')
    assert.equal(data.get('line_items[0][price_data][currency]'), 'inr')
    assert.equal(data.get('client_reference_id'), 'example-order')
    assert.equal(data.get('success_url'), target)
  }
  assert.equal(calls.length, 2)
})
