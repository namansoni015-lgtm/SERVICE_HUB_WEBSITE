import { Router } from 'express'
import { MongoServerError, ObjectId } from 'mongodb'
import { SUPPLIER } from '../../shared/gst'
import { currentUserId, requireAuth, type SessionUser } from '../auth'
import { collections, getDb, type BookingDoc } from '../db'
import { ApiError } from '../errors'
import { calculateInvoice, financialYear } from '../pricing'
import { addDays, nowInIndia } from '../time'
import { createBookingBody, paginationQuery, parseObjectId } from '../validation'
import { findActiveService } from './services'

export const bookingsRouter = Router()
bookingsRouter.use(requireAuth)

const MAX_DAYS_AHEAD = 60

const serializeBooking = (b: BookingDoc) => ({
  id: String(b._id),
  serviceId: String(b.serviceId),
  service: b.service,
  date: b.date,
  slot: b.slot,
  customer: b.customer,
  notes: b.notes ?? null,
  pricing: b.pricing,
  invoiceNumber: b.invoiceNumber ?? null,
  status: b.status,
  createdAt: b.createdAt.toISOString(),
  cancelledAt: b.cancelledAt?.toISOString() ?? null,
  supplier: SUPPLIER,
})

/** Unknown ids and other people's bookings both answer 404, so ids can't be probed. */
async function findOwnBooking(rawId: string, userId: ObjectId) {
  const _id = parseObjectId(rawId, 'booking id')
  const { bookings } = collections(await getDb())
  const booking = await bookings.findOne({ _id, userId })
  if (!booking) throw new ApiError(404, 'BOOKING_NOT_FOUND', 'That booking does not exist.')
  return booking
}

bookingsRouter.get('/', async (req, res) => {
  const { page, limit } = paginationQuery.parse(req.query)
  const userId = currentUserId(res)
  const { bookings } = collections(await getDb())
  const [items, total] = await Promise.all([
    bookings
      .find({ userId })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    bookings.countDocuments({ userId }),
  ])
  res.json({
    data: items.map(serializeBooking),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  })
})

bookingsRouter.get('/:id', async (req, res) => {
  const booking = await findOwnBooking(req.params.id, currentUserId(res))
  res.json({ data: serializeBooking(booking) })
})

bookingsRouter.post('/', async (req, res) => {
  const body = createBookingBody.parse(req.body)
  const user = res.locals.user as SessionUser

  const now = nowInIndia()
  if (body.date < now.date || (body.date === now.date && body.slot <= now.time)) {
    throw new ApiError(422, 'SLOT_IN_PAST', 'That time has already passed. Pick a later slot.')
  }
  if (body.date > addDays(now.date, MAX_DAYS_AHEAD)) {
    throw new ApiError(422, 'DATE_TOO_FAR', `Bookings open up to ${MAX_DAYS_AHEAD} days ahead.`)
  }

  const service = await findActiveService(body.serviceId)
  const pricing = calculateInvoice({
    unitPricePaise: service.pricePaise,
    quantity: body.quantity,
    gstRatePercent: service.gstRate,
    placeOfSupplyCode: body.customer.stateCode,
  })

  const db = await getDb()
  const { bookings, counters } = collections(db)
  const booking: BookingDoc = {
    _id: new ObjectId(),
    userId: new ObjectId(user.id),
    serviceId: service._id,
    service: {
      name: service.name,
      sacCode: service.sacCode,
      unitLabel: service.unitLabel,
      durationMinutes: service.durationMinutes,
    },
    date: body.date,
    slot: body.slot,
    customer: { ...body.customer, email: user.email },
    notes: body.notes || undefined,
    pricing,
    status: 'confirmed',
    createdAt: new Date(),
  }

  try {
    await bookings.insertOne(booking)
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new ApiError(409, 'SLOT_TAKEN', 'Someone just booked that slot. Please choose another.')
    }
    throw error
  }

  // The invoice number is only drawn once the slot is secured, so a lost race
  // never burns a number and the series stays gap-free.
  const fy = financialYear(booking.createdAt.toISOString().slice(0, 10))
  const counter = await counters.findOneAndUpdate(
    { _id: `invoice-${fy}` },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  )
  booking.invoiceNumber = `LL/${fy}/${String(counter?.seq ?? 0).padStart(5, '0')}`
  await bookings.updateOne({ _id: booking._id }, { $set: { invoiceNumber: booking.invoiceNumber } })

  res.status(201).location(`/api/bookings/${booking._id}`).json({ data: serializeBooking(booking) })
})

bookingsRouter.post('/:id/cancel', async (req, res) => {
  const booking = await findOwnBooking(req.params.id, currentUserId(res))
  if (booking.status === 'cancelled') {
    throw new ApiError(409, 'ALREADY_CANCELLED', 'This booking is already cancelled.')
  }
  const now = nowInIndia()
  if (booking.date < now.date || (booking.date === now.date && booking.slot <= now.time)) {
    throw new ApiError(422, 'BOOKING_STARTED', 'Past bookings cannot be cancelled.')
  }
  const cancelledAt = new Date()
  const { bookings } = collections(await getDb())
  await bookings.updateOne(
    { _id: booking._id, status: 'confirmed' },
    { $set: { status: 'cancelled', cancelledAt } },
  )
  res.json({ data: serializeBooking({ ...booking, status: 'cancelled', cancelledAt }) })
})
