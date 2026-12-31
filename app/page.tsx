import { ServiceCatalog } from '@/components/service-catalog'
import { SWRProvider } from '@/components/swr-provider'
import { listServices } from '@/server/queries'

export const dynamic = 'force-dynamic'

async function initialCatalog() {
  try {
    return { '/api/services?page=1&limit=6': await listServices({ page: 1, limit: 6 }) }
  } catch {
    return {}
  }
}

export default async function HomePage() {
  const fallback = await initialCatalog()
  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-6 border-b border-border pb-10 md:flex-row md:items-end md:justify-between">
        <div className="flex max-w-2xl flex-col gap-4">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">Bengaluru · GSTIN 29AAJCL4821K1Z6</p>
          <h1 className="text-balance text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            Book a service. Get an invoice your accountant will accept.
          </h1>
          <p className="text-pretty leading-relaxed text-muted-foreground">
            Pick a service and a time slot. We price it on our server, apply CGST and SGST or IGST
            based on your state, and issue a numbered tax invoice you can print.
          </p>
        </div>
        <dl className="grid shrink-0 grid-cols-2 gap-x-8 gap-y-2 font-mono text-sm">
          <dt className="text-muted-foreground">Karnataka</dt>
          <dd>CGST + SGST</dd>
          <dt className="text-muted-foreground">Other states</dt>
          <dd>IGST</dd>
          <dt className="text-muted-foreground">Slots</dt>
          <dd>09:00–17:00 IST</dd>
        </dl>
      </section>
      <SWRProvider fallback={fallback}>
        <ServiceCatalog />
      </SWRProvider>
    </div>
  )
}
