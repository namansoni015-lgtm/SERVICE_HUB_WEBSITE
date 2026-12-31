import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../server/app'
import { closeDb, getDb } from '../server/db'

const hasDb = Boolean(process.env.MONGODB_URI)
// dbName() is read lazily, so this isolates the suite in its own database.
process.env.MONGODB_DB = 'service_booking_test'

function istDate(offsetDays: number) {
  return new Date(Date.now() + 5.5 * 3600_000 + offsetDays * 86_400_000).toISOString().slice(0, 10)
}

// The session cookie is Secure, so supertest's agent will not replay it over
// plain HTTP. Capture it on register and send it explicitly instead.
function sessionCookie(res: request.Response) {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined
  const cookie = raw?.find((c) => c.startsWith('ledgerline_session='))
  if (!cookie) throw new Error('No session cookie set')
  return cookie.split(';')[0]
}

describe.skipIf(!hasDb)('Express API', () => {
  const app = createApp()
  let alice: string
  let bob: string
  let serviceId: string
  let bookingId: string

  const as = (cookie: string) => ({
    get: (url: string) => request(app).get(url).set('Cookie', cookie),
    post: (url: string) => request(app).post(url).set('Cookie', cookie),
  })

  const bookingBody = () => ({
    serviceId,
    date: istDate(3),
    slot: '10:00',
    quantity: 2,
    customer: { name: 'Alice Rao', phone: '9876543210', stateCode: '29', address: '12 MG Road, Bengaluru' },
  })

  beforeAll(async () => {
    await getDb()
    const res = await request(app).get('/api/services?limit=50')
    serviceId = res.body.data.find((s: { slug: string }) => s.slug === 'deep-home-cleaning').id
    alice = sessionCookie(
      await request(app).post('/api/auth/register').send({ name: 'Alice', email: 'alice@test.dev', password: 'correct-horse' }).expect(201),
    )
    bob = sessionCookie(
      await request(app).post('/api/auth/register').send({ name: 'Bob', email: 'bob@test.dev', password: 'correct-horse' }).expect(201),
    )
  })

  afterAll(async () => {
    if (!hasDb) return
    // Atlas app users usually lack dropDatabase; dropping collections is allowed.
    const db = await getDb()
    for (const c of await db.listCollections({}, { nameOnly: true }).toArray()) {
      await db.dropCollection(c.name)
    }
    await closeDb()
  })

  it('paginates services and validates the query', async () => {
    const res = await request(app).get('/api/services?page=2&limit=3').expect(200)
    expect(res.body.data).toHaveLength(3)
    expect(res.body.pagination).toMatchObject({ page: 2, limit: 3, total: 10, totalPages: 4 })
    const bad = await request(app).get('/api/services?limit=500').expect(400)
    expect(bad.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('returns 400 for a malformed id and 404 for an unknown one', async () => {
    expect((await request(app).get('/api/services/nope').expect(400)).body.error.code).toBe('INVALID_ID')
    expect((await request(app).get('/api/services/64b000000000000000000000').expect(404)).body.error.code).toBe('SERVICE_NOT_FOUND')
  })

  it('rejects duplicate emails', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'alice@test.dev', password: 'correct-horse' })
      .expect(409)
    expect(res.body.error.code).toBe('EMAIL_TAKEN')
  })

  it('requires sign-in to book', async () => {
    const res = await request(app).post('/api/bookings').send(bookingBody()).expect(401)
    expect(res.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('rejects a price sent by the browser', async () => {
    const res = await as(alice).post('/api/bookings').send({ ...bookingBody(), pricePaise: 1 }).expect(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('creates a booking with server-calculated GST and an invoice number', async () => {
    const res = await as(alice).post('/api/bookings').send(bookingBody()).expect(201)
    bookingId = res.body.data.id
    expect(res.body.data.pricing).toMatchObject({ taxableValue: 499800, cgst: 44982, sgst: 44982, igst: 0, total: 589764 })
    expect(res.body.data.invoiceNumber).toMatch(/^LL\/\d{4}-\d{2}\/\d{5}$/)
  })

  it('prevents double-booking the same slot', async () => {
    const res = await as(bob).post('/api/bookings').send(bookingBody()).expect(409)
    expect(res.body.error.code).toBe('SLOT_TAKEN')
  })

  it('only shows bookings to their owner', async () => {
    await as(alice).get(`/api/bookings/${bookingId}`).expect(200)
    expect((await as(bob).get(`/api/bookings/${bookingId}`).expect(404)).body.error.code).toBe('BOOKING_NOT_FOUND')
    expect((await as(bob).get('/api/bookings').expect(200)).body.data).toHaveLength(0)
    await as(bob).post(`/api/bookings/${bookingId}/cancel`).expect(404)
  })

  it('cancels once and frees the slot for an inter-state customer', async () => {
    const res = await as(alice).post(`/api/bookings/${bookingId}/cancel`).expect(200)
    expect(res.body.data.status).toBe('cancelled')
    expect((await as(alice).post(`/api/bookings/${bookingId}/cancel`).expect(409)).body.error.code).toBe('ALREADY_CANCELLED')
    const rebooked = await as(bob)
      .post('/api/bookings')
      .send({ ...bookingBody(), customer: { ...bookingBody().customer, stateCode: '27' } })
      .expect(201)
    expect(rebooked.body.data.pricing).toMatchObject({ cgst: 0, sgst: 0, igst: 89964, total: 589764 })
  })

  it('rejects wrong passwords', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'alice@test.dev', password: 'wrong-password' }).expect(401)
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS')
  })
})
