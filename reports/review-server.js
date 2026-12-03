// Loopback-only review harness. Synthetic identities never authenticate real customers.
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { preview } from 'vite'
import { Orders, samples } from './orders.js'
import { acceptEvent, stripeSandbox } from './stripe.js'

const port = Number(process.env.REPORT_REVIEW_PORT || 4326)
const origin = 'http://127.0.0.1:' + port
const orders = new Orders(process.env.REPORT_REVIEW_DB || join(mkdtempSync(join(tmpdir(), 'grahmitr-')), 'orders.db'))
const gateway = process.env.REPORT_STRIPE_TEST_KEY
  ? stripeSandbox(process.env.REPORT_STRIPE_TEST_KEY, process.env.REPORT_STRIPE_WEBHOOK_SECRET) : null
const buyers = ['Reviewer A', 'Reviewer B']
const base = '/Astrology_app/'
const route = base + 'review-api/'
orders.db.exec('CREATE TABLE IF NOT EXISTS review_sessions (id TEXT PRIMARY KEY, namespace TEXT NOT NULL, buyer TEXT)')

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 65536) throw new Error('Request too large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

async function handle(req, res, next) {
  if (!req.url?.startsWith(route)) return next()
  const action = req.url.slice(route.length)
  function send(status, value) {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
    res.end(JSON.stringify(value))
  }
  if (req.headers.host !== new URL(origin).host) return send(403, {})
  if (action === 'webhook' && req.method === 'POST' && gateway) {
    const event = gateway.verify(await readBody(req), req.headers['stripe-signature'])
    acceptEvent(orders, event)
    return send(200, {})
  }
  if (!['GET', 'POST'].includes(req.method)) return send(405, {})
  const token = req.headers.cookie?.match(/(?:^|; )report_review=([a-f0-9-]+)/)?.[1]
  let session = token && orders.db.prepare('SELECT * FROM review_sessions WHERE id=?').get(token)
  if (!session) {
    session = { id: randomUUID(), namespace: randomUUID(), buyer: null }
    orders.db.prepare('INSERT INTO review_sessions(id,namespace) VALUES (?,?)').run(session.id, session.namespace)
    res.setHeader('set-cookie', 'report_review=' + session.id + '; Max-Age=86400; HttpOnly; SameSite=Lax; Path=' + route)
  }
  const owner = session.namespace + '/' + session.buyer
  const state = () => ({ buyer: session.buyer, gateway: gateway ? 'stripe' : 'fixture', orders: session.buyer ? orders.list(owner) : [] })
  if (req.method === 'GET' && action === 'shelf') return send(200, state())
  if (req.method !== 'POST' || req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') return send(403, {})
  const body = JSON.parse(await readBody(req))
  if (action === 'reviewer' && (body.buyer === null || buyers.includes(body.buyer))) {
    orders.db.prepare('UPDATE review_sessions SET buyer=? WHERE id=?').run(body.buyer, session.id)
    return send(200, {})
  }
  if (!session.buyer) return send(401, {})
  if (action === 'checkout') {
    if (!samples.has(body.profile) || !/^[a-f0-9-]{36}$/.test(body.request)) return send(400, {})
    const row = orders.create(owner, body.request, body.profile, samples.get(body.profile))
    if (row.payment !== 'pending') return send(200, { id: row.id })
    if (gateway) {
      const checkout = await gateway.checkout(row, origin + base + 'reports.html')
      orders.bind(row.id, checkout.id)
      return send(200, { id: row.id, url: checkout.url })
    }
    orders.bind(row.id, 'fixture-' + row.id)
    return send(200, { id: row.id })
  }
  const row = orders.find(owner, String(body.id))
  if (!row) return send(404, {})
  if (action === 'resume' && gateway && row.payment === 'pending') {
    const checkout = await gateway.checkout(row, origin + base + 'reports.html')
    orders.bind(row.id, checkout.id)
    return send(200, { url: checkout.url })
  }
  if (action === 'open' && row.payment === 'paid' && row.delivery === 'ready') return send(200, JSON.parse(row.facts))
  if (action === 'support') orders.support(owner, row.id)
  else if (action === 'simulate' && !gateway) {
    if (['paid', 'failed', 'cancelled'].includes(body.event)) orders.settle(row.id, row.checkout, body.event)
    else if (['ready', 'delivery-failed'].includes(body.event)) orders.deliver(row.id, body.event === 'ready')
    else return send(400, {})
  } else return send(409, {})
  send(200, {})
}

await preview({
  base, preview: { host: '127.0.0.1', port, strictPort: true },
  plugins: [{ name: 'local-report-review', configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => handle(req, res, next).catch(() => {
      res.writeHead(400, { 'cache-control': 'no-store' }); res.end()
    }))
  } }],
})
console.log('Report review: ' + origin + base)
