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
