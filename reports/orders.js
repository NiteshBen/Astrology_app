import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { calculateChart, signs } from '../src/chart.js'
import { defaultCity } from '../src/panchang.js'

export const price = 19900 // INR minor units
export const samples = new Map([
  ['asha', { name: 'Asha', date: '1990-06-15', time: '09:00', city: defaultCity }],
  ['ravi', { name: 'Ravi', date: '1987-02-14', time: '19:30', city: { city: 'Mumbai', lat: 19.076, lng: 72.878, timezone: 'Asia/Kolkata' } }],
])

export function reportFor(profile) {
  const { rising, moon, nakshatra, pada } = calculateChart(profile)
  return { ascendant: signs[rising.sign], moon: signs[moon.sign], nakshatra, pada }
}

export class Orders {
  constructor(file) {
    this.db = new DatabaseSync(file)
    this.db.exec(`CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL, request TEXT NOT NULL, profile TEXT NOT NULL,
      name TEXT NOT NULL, facts TEXT NOT NULL, payment TEXT NOT NULL DEFAULT 'pending',
      delivery TEXT NOT NULL DEFAULT 'waiting', checkout TEXT UNIQUE, support INTEGER DEFAULT 0,
      UNIQUE(owner, request))`)
  }

  create(owner, request, profileId, profile) {
    const facts = JSON.stringify(reportFor(profile))
    this.db.prepare('INSERT INTO orders(id,owner,request,profile,name,facts) VALUES (?,?,?,?,?,?) ON CONFLICT(owner,request) DO NOTHING')
      .run(randomUUID(), owner, request, profileId, profile.name, facts)
    const row = this.db.prepare('SELECT * FROM orders WHERE owner=? AND request=?').get(owner, request)
    if (row.profile !== profileId) throw new Error('Checkout request already used')
    return row
  }

  bind(id, checkout) {
    this.db.prepare('UPDATE orders SET checkout=? WHERE id=? AND (checkout IS NULL OR checkout=?)').run(checkout, id, checkout)
  }

  // A confirmed settlement wins over delayed failure/expiry notifications.
  settle(id, checkout, payment) {
    const order = this.db.prepare('SELECT checkout FROM orders WHERE id=?').get(id)
    if (order && order.checkout === null) throw new Error('Checkout binding pending')
    if (!order || order.checkout !== checkout) return false
    if (!['paid', 'failed', 'cancelled'].includes(payment)) return
    this.db.prepare(`UPDATE orders SET payment=?, delivery=CASE WHEN ?='paid' THEN 'preparing' ELSE 'waiting' END
      WHERE id=? AND checkout=? AND payment!='paid' AND (payment='pending' OR ?='paid')`)
      .run(payment, payment, id, checkout, payment)
    return true
  }

  deliver(id, successful) {
    this.db.prepare("UPDATE orders SET delivery=? WHERE id=? AND payment='paid' AND delivery IN ('preparing','failed')")
      .run(successful ? 'ready' : 'failed', id)
  }

  support(owner, id) {
    this.db.prepare('UPDATE orders SET support=1 WHERE owner=? AND id=?').run(owner, id)
  }

  list(owner) {
    return this.db.prepare('SELECT id,name,payment,delivery,support FROM orders WHERE owner=? ORDER BY rowid DESC').all(owner)
  }

  find(owner, id) {
    return this.db.prepare('SELECT * FROM orders WHERE owner=? AND id=?').get(owner, id)
  }
}
