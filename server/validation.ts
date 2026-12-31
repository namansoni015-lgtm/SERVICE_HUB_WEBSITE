import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { STATE_CODES, TIME_SLOTS } from '../shared/gst'
import { ApiError } from './errors'

export function parseObjectId(value: string, label = 'id') {
  if (!ObjectId.isValid(value) || String(new ObjectId(value)) !== value) {
    throw new ApiError(400, 'INVALID_ID', `The ${label} "${value}" is not a valid id.`)
  }
  return new ObjectId(value)
}

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
})

export const serviceListQuery = paginationQuery.extend({
  category: z.string().trim().min(1).max(40).optional(),
})

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD.')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Not a real calendar date.')

export const availabilityQuery = z.object({ date: isoDate })

export const quoteQuery = z.object({
  quantity: z.coerce.number().int().min(1).max(10).default(1),
  stateCode: z.enum(STATE_CODES, { error: 'Choose a valid Indian state.' }),
})

const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

/**
 * Note there is no price field: the client chooses what and when, the server
 * decides how much. `.strict()` rejects any extra keys such as `price`.
 */
export const createBookingBody = z
  .object({
    serviceId: z.string().min(1, 'Choose a service.'),
    date: isoDate,
    slot: z.enum(TIME_SLOTS, { error: 'Choose one of the offered time slots.' }),
    quantity: z.number().int().min(1).max(10),
    customer: z
      .object({
        name: z.string().trim().min(2, 'Name is too short.').max(80),
        phone: z
          .string()
          .trim()
          .regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number.'),
        stateCode: z.enum(STATE_CODES, { error: 'Choose a valid Indian state.' }),
        address: z.string().trim().min(5, 'Address is too short.').max(200),
        gstin: z
          .string()
          .trim()
          .toUpperCase()
          .regex(GSTIN_PATTERN, 'GSTIN must be 15 characters, e.g. 29ABCDE1234F1Z5.')
          .optional()
          .or(z.literal('').transform(() => undefined)),
      })
      .strict()
      .refine((c) => !c.gstin || c.gstin.slice(0, 2) === c.stateCode, {
        message: 'The first two digits of the GSTIN must match the selected state.',
        path: ['gstin'],
      }),
    notes: z.string().trim().max(300).optional(),
  })
  .strict()

export const registerBody = z
  .object({
    name: z.string().trim().min(2, 'Name is too short.').max(80),
    email: z.string().trim().toLowerCase().email('Enter a valid email.').max(120),
    password: z.string().min(8, 'Use at least 8 characters.').max(128),
  })
  .strict()

export const loginBody = z
  .object({
    email: z.string().trim().toLowerCase().email('Enter a valid email.'),
    password: z.string().min(1, 'Enter your password.').max(128),
  })
  .strict()
