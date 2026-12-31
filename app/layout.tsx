import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google'
import { cookies } from 'next/headers'
import { SiteHeader } from '@/components/site-header'
import { SWRProvider } from '@/components/swr-provider'
import { SESSION_COOKIE } from '@/server/auth'
import { findSessionUser } from '@/server/queries'
import './globals.css'

const _plexSans = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })
const _plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500', '600'] })

export const metadata: Metadata = {
  title: 'Ledgerline — Book services with a proper GST invoice',
  description:
    'Book home and business services by the hour, with server-calculated CGST, SGST and IGST on every printable invoice.',
  generator: 'v0.app',
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f3f4f1',
}

async function initialSession() {
  try {
    const token = (await cookies()).get(SESSION_COOKIE)?.value
    return { '/api/auth/me': { data: await findSessionUser(token) } }
  } catch {
    return {}
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en-IN" className="bg-background">
      <body className="min-h-dvh antialiased">
        <SWRProvider fallback={await initialSession()}>
          <SiteHeader />
          <main className="mx-auto w-full max-w-6xl px-4 pb-20 pt-8 md:px-8 print:max-w-none print:p-0">
            {children}
          </main>
        </SWRProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
