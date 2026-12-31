import { forwardToExpress } from '@/server/next-bridge'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const handler = (request: Request) => forwardToExpress(request)

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE }
