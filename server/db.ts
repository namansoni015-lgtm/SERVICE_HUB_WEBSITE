import { MongoClient, type Db, type ObjectId } from 'mongodb'
import type { InvoiceTotals } from './pricing'
import { SEED_SERVICES, type SeedService } from './seed-data'

export interface ServiceDoc extends SeedService {
  _id: ObjectId
  active: boolean
}

export interface UserDoc {
  _id: ObjectId
  name: string
  email: string
  passwordHash: string
  createdAt: Date
}

export interface SessionDoc {
  _id: ObjectId
  tokenHash: string
  userId: ObjectId
  expiresAt: Date
}

export interface BookingDoc {
  _id: ObjectId
  userId: ObjectId
  serviceId: ObjectId
  service: {
    name: string
    sacCode: string
    unitLabel: string
    durationMinutes: number
  }
  date: string
  slot: string
  customer: {
    name: string
    phone: string
    email: string
    stateCode: string
    address: string
    gstin?: string
  }
  notes?: string
  pricing: InvoiceTotals
  invoiceNumber?: string
  status: 'confirmed' | 'cancelled'
  createdAt: Date
  cancelledAt?: Date
}

const globalForMongo = globalThis as unknown as {
  __mongoClient?: Promise<MongoClient>
  __mongoReady?: Map<string, Promise<void>>
}

function getClient() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    throw new Error('MONGODB_URI is not set. Connect the MongoDB Atlas integration.')
  }
  globalForMongo.__mongoClient ??= new MongoClient(uri, { appName: 'ledgerline-booking' })
    .connect()
    .catch((error) => {
      globalForMongo.__mongoClient = undefined
      throw error
    })
  return globalForMongo.__mongoClient
}

export function dbName() {
  return process.env.MONGODB_DB ?? 'service_booking'
}

export async function getDb(): Promise<Db> {
  const client = await getClient()
  const db = client.db(dbName())
  globalForMongo.__mongoReady ??= new Map()
  const name = db.databaseName
  if (!globalForMongo.__mongoReady.has(name)) {
    const ready = prepare(db).catch((error) => {
      globalForMongo.__mongoReady?.delete(name)
      throw error
    })
    globalForMongo.__mongoReady.set(name, ready)
  }
  await globalForMongo.__mongoReady.get(name)
  return db
}

export async function closeDb() {
  const client = await globalForMongo.__mongoClient
  globalForMongo.__mongoClient = undefined
  globalForMongo.__mongoReady = undefined
  await client?.close()
}

export const collections = (db: Db) => ({
  services: db.collection<ServiceDoc>('services'),
  users: db.collection<UserDoc>('users'),
  sessions: db.collection<SessionDoc>('sessions'),
  bookings: db.collection<BookingDoc>('bookings'),
  counters: db.collection<{ _id: string; seq: number }>('counters'),
})

async function prepare(db: Db) {
  const c = collections(db)
  await Promise.all([
    c.services.createIndex({ slug: 1 }, { unique: true }),
    c.services.createIndex({ active: 1, category: 1, name: 1 }),
    c.users.createIndex({ email: 1 }, { unique: true }),
    c.sessions.createIndex({ tokenHash: 1 }, { unique: true }),
    c.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    c.bookings.createIndex({ userId: 1, createdAt: -1 }),
    c.bookings.createIndex(
      { serviceId: 1, date: 1, slot: 1 },
      { unique: true, partialFilterExpression: { status: 'confirmed' }, name: 'one_confirmed_per_slot' },
    ),
    c.bookings.createIndex(
      { invoiceNumber: 1 },
      { unique: true, partialFilterExpression: { invoiceNumber: { $type: 'string' } } },
    ),
  ])
  await seedServices(db)
}

export async function seedServices(db: Db) {
  const { services } = collections(db)
  await services.bulkWrite(
    SEED_SERVICES.map((service) => ({
      updateOne: {
        filter: { slug: service.slug },
        update: { $setOnInsert: { ...service, active: true } },
        upsert: true,
      },
    })),
  )
}
