import './style.css'
import { setupLanguage, t } from './language.js'

const $ = id => document.getElementById(id)
const states = { pending: 'Payment pending', paid: 'Paid', failed: 'Payment failed', cancelled: 'Checkout cancelled' }
const delivery = { waiting: 'Awaiting payment', preparing: 'Preparing report', ready: 'Ready to read', failed: 'Delivery failed' }
let shelf
let opened
let notice = ''
let requestId
let busy = false

function element(tag, text) {
  const node = document.createElement(tag)
  node.textContent = text
  return node
}

async function api(action, body) {
  const response = await fetch('./review-api/' + action, body === undefined
    ? { cache: 'no-store' }
    : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  if (!response.ok) throw new Error('Review request failed')
  return response.json()
}

async function run(action) {
  if (busy) return
  busy = true
  $('shop').inert = true
  notice = ''
  try {
    await action()
    const current = await api('shelf')
    if (current.buyer !== shelf?.buyer) opened = null
    shelf = current
  } catch {
    notice = 'Could not confirm the change. Refresh the shelf before retrying.'
  } finally {
    busy = false
    $('shop').inert = false
    render()
  }
}

function drawOrder(order) {
  const card = element('article', '')
  card.className = 'panchang-card'
  card.append(element('h3', t('Birth chart portrait') + ' · ' + t(order.name)),
    element('p', t('Order') + ' ' + order.id),
    element('p', t(states[order.payment]) + ' · ' + t(delivery[order.delivery])),
    element('p', t('Amount paid') + ' · ' + (order.payment === 'paid' ? '₹199' : '₹0')))
  function button(label, action) {
    const control = element('button', t(label))
    control.type = 'button'
    control.addEventListener('click', () => run(action))
    card.append(control)
  }
  function simulate(label, event) {
    button(label, () => api('simulate', { id: order.id, event }))
  }
  if (shelf.gateway === 'fixture' && order.payment === 'pending') {
    simulate('Simulate payment', 'paid')
    simulate('Simulate payment failure', 'failed')
    simulate('Cancel checkout', 'cancelled')
  }
  if (shelf.gateway === 'stripe' && order.payment === 'pending') {
    button('Resume test checkout', async () => location.assign((await api('resume', { id: order.id })).url))
  }
  if (shelf.gateway === 'fixture' && ['preparing', 'failed'].includes(order.delivery)) {
    simulate('Deliver test report', 'ready')
    if (order.delivery === 'preparing') simulate('Simulate delivery failure', 'delivery-failed')
  }
  if (order.delivery === 'ready') button('Open report', async () => {
    opened = { name: order.name, facts: await api('open', { id: order.id }) }
    render()
    $('portrait').focus()
  })
  if (order.support) card.append(element('p', t('Support request recorded locally with this order.')))
  else button('Request report support', () => api('support', { id: order.id }))
  return card
}

function render() {
  $('report-status').textContent = t(notice)
  $('shop').hidden = !shelf
  $('purchase').hidden = !shelf?.buyer
  $('buyer').value = shelf?.buyer || ''
  $('shelf').replaceChildren(...(shelf?.orders || []).map(drawOrder))
  if (shelf?.buyer && !shelf.orders.length) $('shelf').append(element('p', t('Your shelf is empty.')))
  $('portrait').hidden = !opened
  if (!opened) return $('portrait').replaceChildren()
  const { ascendant, moon, nakshatra, pada } = opened.facts
  $('portrait').replaceChildren(element('h2', t('Birth chart portrait') + ' · ' + t(opened.name)),
    element('h3', t('Ascendant') + ' · ' + t(ascendant)),
    element('p', t('Your ascendant anchors the first whole-sign house. The remaining houses follow in zodiac order.')),
    element('h3', t('Moon sign') + ' · ' + t(moon)),
    element('p', t('This sign contains the Moon at birth and need not match the sign rising on the horizon.')),
    element('h3', t('Nakshatra') + ' · ' + t(nakshatra) + ' · ' + t('Pada') + ' ' + pada),
    element('p', t('The quarter narrows the lunar position to one of four equal parts of this nakshatra.')))
}

$('buyer').addEventListener('change', () => {
  const buyer = $('buyer').value || null
  opened = null
  requestId = undefined
  $('shelf').replaceChildren()
  $('portrait').replaceChildren()
  run(() => api('reviewer', { buyer }))
})
$('subject').addEventListener('change', () => { requestId = undefined })
$('checkout').addEventListener('click', () => run(async () => {
  requestId ??= crypto.randomUUID()
  const receipt = await api('checkout', { request: requestId, profile: $('subject').value })
  requestId = undefined
  if (receipt.url) location.assign(receipt.url)
}))
$('refresh').addEventListener('click', () => run(() => {}))
setupLanguage(render)
async function start() {
  // Published static pages never offer a simulator or send a checkout request.
  if (location.hostname === '127.0.0.1') {
    try { shelf = await api('shelf') } catch { /* Static preview without review service. */ }
  }
  if (!shelf) notice = 'Purchasing is currently unavailable.'
  render()
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && shelf) {
    opened = null
    render()
    run(() => {})
  }
})
window.addEventListener('pageshow', event => { if (event.persisted) location.reload() })
start()
