import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { Router, type CookieOptions, type RequestHandler, type Response } from 'express'
import { rateLimit } from 'express-rate-limit'
import { MongoServerError, ObjectId } from 'mongodb'
import { collections, getDb, type UserDoc } from './db'
import { ApiError } from './errors'
import { findSessionUser, hashToken } from './queries'
import { loginBody, registerBody } from './validation'

export const SESSION_COOKIE = 'ledgerline_session'
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

// SameSite=None lets the session survive inside the v0 preview iframe;
// Secure is required alongside it (localhost counts as a secure context).
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  path: '/',
}

export interface SessionUser {
  id: string
  name: string
  email: string
}


const publicUser = (user: UserDoc): SessionUser => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
})

async function startSession(res: Response, userId: ObjectId) {
  const token = randomBytes(32).toString('base64url')
  const { sessions } = collections(await getDb())
  await sessions.insertOne({
    _id: new ObjectId(),
    tokenHash: hashToken(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  })
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_MS })
}

/** Attaches `res.locals.user` when a valid session cookie is present. */
export const loadSession: RequestHandler = async (req, res, next) => {
  const user = await findSessionUser(req.cookies?.[SESSION_COOKIE])
  if (user) res.locals.user = user
  next()
}

export const requireAuth: RequestHandler = (_req, res, next) => {
  if (!res.locals.user) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.')
  }
  next()
}

export function currentUserId(res: Response) {
  return new ObjectId((res.locals.user as SessionUser).id)
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again in a few minutes.' },
    })
  },
})

// A real hash to compare against when the email is unknown, so response time
// does not reveal which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10)

export const authRouter = Router()

authRouter.post('/register', authLimiter, async (req, res) => {
  const body = registerBody.parse(req.body)
  const { users } = collections(await getDb())
  const user: UserDoc = {
    _id: new ObjectId(),
    name: body.name,
    email: body.email,
    passwordHash: await bcrypt.hash(body.password, 12),
    createdAt: new Date(),
  }
  try {
    await users.insertOne(user)
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists.')
    }
    throw error
  }
  await startSession(res, user._id)
  res.status(201).json({ data: publicUser(user) })
})

authRouter.post('/login', authLimiter, async (req, res) => {
  const body = loginBody.parse(req.body)
  const { users } = collections(await getDb())
  const user = await users.findOne({ email: body.email })
  const valid = await bcrypt.compare(body.password, user?.passwordHash ?? DUMMY_HASH)
  if (!user || !valid) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
  }
  await startSession(res, user._id)
  res.json({ data: publicUser(user) })
})

authRouter.post('/logout', async (req, res) => {
  const token: unknown = req.cookies?.[SESSION_COOKIE]
  if (typeof token === 'string') {
    const { sessions } = collections(await getDb())
    await sessions.deleteOne({ tokenHash: hashToken(token) })
  }
  res.clearCookie(SESSION_COOKIE, cookieOptions)
  res.status(204).end()
})

authRouter.get('/me', (_req, res) => {
  res.json({ data: (res.locals.user as SessionUser | undefined) ?? null })
})
