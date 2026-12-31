import cookieParser from 'cookie-parser'
import express from 'express'
import { authRouter, loadSession } from './auth'
import { errorHandler, notFoundRoute } from './errors'
import { bookingsRouter } from './routes/bookings'
import { servicesRouter } from './routes/services'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  // Requests arrive through the Next.js bridge on loopback; trust it for client IPs.
  app.set('trust proxy', 'loopback')

  app.use(express.json({ limit: '20kb' }))
  app.use(cookieParser())
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  app.get('/api/health', (_req, res) => {
    res.json({ data: { status: 'ok' } })
  })

  app.use('/api', loadSession)
  app.use('/api/auth', authRouter)
  app.use('/api/services', servicesRouter)
  app.use('/api/bookings', bookingsRouter)

  app.use(notFoundRoute)
  app.use(errorHandler)
  return app
}
