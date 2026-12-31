import { Router } from 'express'
import { TIME_SLOTS } from '../../shared/gst'
import { collections, getDb } from '../db'
import { ApiError } from '../errors'
import { calculateInvoice } from '../pricing'
import { listServices, serializeService } from '../queries'
import { nowInIndia } from '../time'
import { availabilityQuery, parseObjectId, quoteQuery, serviceListQuery } from '../validation'

export { serializeService }

export const servicesRouter = Router()

export async function findActiveService(rawId: string) {
  const _id = parseObjectId(rawId, 'service id')
  const { services } = collections(await getDb())
  const service = await services.findOne({ _id, active: true })
  if (!service) throw new ApiError(404, 'SERVICE_NOT_FOUND', 'That service does not exist.')
  return service
}

servicesRouter.get('/', async (req, res) => {
  const query = serviceListQuery.parse(req.query)
  res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=300')
  res.json(await listServices(query))
})

servicesRouter.get('/:id', async (req, res) => {
  const service = await findActiveService(req.params.id)
  res.json({ data: serializeService(service) })
})

servicesRouter.get('/:id/availability', async (req, res) => {
  const { date } = availabilityQuery.parse(req.query)
  const service = await findActiveService(req.params.id)
  const { bookings } = collections(await getDb())
  const taken = new Set(
    (
      await bookings
        .find({ serviceId: service._id, date, status: 'confirmed' }, { projection: { slot: 1 } })
        .toArray()
    ).map((b) => b.slot),
  )
  const now = nowInIndia()
  res.json({
    data: {
      date,
      slots: TIME_SLOTS.map((slot) => {
        const past = date < now.date || (date === now.date && slot <= now.time)
        return { slot, available: !past && !taken.has(slot), reason: past ? 'past' : taken.has(slot) ? 'booked' : null }
      }),
    },
  })
})

/** Server-calculated price preview. The booking itself recalculates from scratch. */
servicesRouter.get('/:id/quote', async (req, res) => {
  const { quantity, stateCode } = quoteQuery.parse(req.query)
  const service = await findActiveService(req.params.id)
  res.json({
    data: calculateInvoice({
      unitPricePaise: service.pricePaise,
      quantity,
      gstRatePercent: service.gstRate,
      placeOfSupplyCode: stateCode,
    }),
  })
})
