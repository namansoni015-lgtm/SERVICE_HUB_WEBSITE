import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createApp } from './app'

/**
 * Runs the Express app on a private loopback port inside the Next.js server
 * process (locally and in a Vercel function) and forwards /api requests to it.
 * This keeps one deployable while the API stays a plain, testable Express app.
 */
const globalForBridge = globalThis as unknown as {
  __expressBridge?: { server: Server; origin: Promise<string> }
}

function startExpress() {
  const server = createApp().listen(0, '127.0.0.1')
  const origin = new Promise<string>((resolve, reject) => {
    server.once('listening', () => {
      resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)
    })
    server.once('error', reject)
  })
  return { server, origin }
}

if (process.env.NODE_ENV !== 'production' && globalForBridge.__expressBridge) {
  // Pick up API edits on hot reload instead of serving a stale app.
  globalForBridge.__expressBridge.server.close()
  globalForBridge.__expressBridge = undefined
}

const HOP_BY_HOP = ['host', 'connection', 'content-length', 'transfer-encoding', 'keep-alive']

export async function forwardToExpress(request: Request) {
  globalForBridge.__expressBridge ??= startExpress()
  const origin = await globalForBridge.__expressBridge.origin

  const url = new URL(request.url)
  const headers = new Headers(request.headers)
  for (const name of HOP_BY_HOP) headers.delete(name)

  const hasBody = !['GET', 'HEAD'].includes(request.method)
  const upstream = await fetch(`${origin}${url.pathname}${url.search}`, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: 'manual',
  })

  const responseHeaders = new Headers()
  upstream.headers.forEach((value, key) => {
    if (key === 'set-cookie' || HOP_BY_HOP.includes(key) || key === 'content-encoding') return
    responseHeaders.set(key, value)
  })
  for (const cookie of upstream.headers.getSetCookie()) {
    responseHeaders.append('set-cookie', cookie)
  }

  return new Response(upstream.status === 204 ? null : upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  })
}
