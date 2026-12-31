import { createHash } from 'node:crypto'
import { ObjectId } from 'mongodb'
import { collections, getDb, type ServiceDoc } from './db'

export const serializeService = (s: ServiceDoc) => ({
  id: String(s._id),
  slug: s.slug,
  name: s.name,
  category: s.category,
  description: s.description,
  durationMinutes: s.durationMinutes,
  unitLabel: s.unitLabel,
  pricePaise: s.pricePaise,
  gstRate: s.gstRate,
  sacCode: s.sacCode,
})

export async function listServices({ page, limit, category }: { page: number; limit: number; category?: string }) {
  const { services } = collections(await getDb())
  const filter = { active: true, ...(category ? { category } : {}) }
  const [items, total, categories] = await Promise.all([
    services
      .find(filter)
      .sort({ category: 1, name: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    services.countDocuments(filter),
    services.distinct('category', { active: true }),
  ])
  return {
    data: items.map(serializeService),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    meta: { categories: categories.sort() },
  }
}

/** Returns null for malformed or unknown ids instead of throwing. */
export async function findActiveServiceOrNull(rawId: string) {
  if (!ObjectId.isValid(rawId) || String(new ObjectId(rawId)) !== rawId) return null
  const { services } = collections(await getDb())
  return services.findOne({ _id: new ObjectId(rawId), active: true })
}

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export async function findSessionUser(token: unknown) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null
  const { sessions, users } = collections(await getDb())
  const session = await sessions.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } })
  if (!session) return null
  const user = await users.findOne({ _id: session.userId }, { projection: { name: 1, email: 1 } })
  return user ? { id: String(user._id), name: user.name, email: user.email } : null
}
