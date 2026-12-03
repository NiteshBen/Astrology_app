import Stripe from 'stripe'
import { price } from './orders.js'

export function stripeSandbox(key, signingSecret, httpClient) {
  if (!key?.startsWith('sk_test_') || !signingSecret?.startsWith('whsec_')) throw new Error('Stripe test credentials required')
  const stripe = new Stripe(key, { httpClient })
  return {
    async checkout(order, returnUrl) {
      return stripe.checkout.sessions.create({
        mode: 'payment', client_reference_id: order.id,
        line_items: [{ quantity: 1, price_data: { currency: 'inr', unit_amount: price, product_data: { name: 'Birth chart portrait' } } }],
        success_url: returnUrl, cancel_url: returnUrl,
      }, { idempotencyKey: order.id })
    },
    verify(body, signature) {
      return stripe.webhooks.constructEvent(body, signature, signingSecret)
    },
  }
}

export function acceptEvent(orders, event) {
  const session = event.data.object
  if (event.livemode !== false || session.object !== 'checkout.session' || session.mode !== 'payment'
      || session.amount_total !== price || session.currency !== 'inr') return
  const states = {
    'checkout.session.completed': session.payment_status === 'paid' ? 'paid' : null,
    'checkout.session.async_payment_succeeded': session.payment_status === 'paid' ? 'paid' : null,
    'checkout.session.async_payment_failed': 'failed',
    'checkout.session.expired': 'cancelled',
  }
  const state = states[event.type]
  if (!state) return
  const bound = orders.settle(session.client_reference_id, session.id, state)
  if (bound && state === 'paid') orders.deliver(session.client_reference_id, true)
}
