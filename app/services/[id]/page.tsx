import { BookingForm } from '@/components/booking-form'
import { SWRProvider } from '@/components/swr-provider'
import { calculateInvoice } from '@/server/pricing'
import { findActiveServiceOrNull, serializeService } from '@/server/queries'
import { SUPPLIER } from '@/shared/gst'

async function initialService(id: string) {
  try {
    const service = await findActiveServiceOrNull(id)
    if (!service) return {}
    return {
      [`/api/services/${id}`]: { data: serializeService(service) },
      [`/api/services/${id}/quote?quantity=1&stateCode=${SUPPLIER.stateCode}`]: {
        data: calculateInvoice({
          unitPricePaise: service.pricePaise,
          quantity: 1,
          gstRatePercent: service.gstRate,
          placeOfSupplyCode: SUPPLIER.stateCode,
        }),
      },
    }
  } catch {
    return {}
  }
}

export default async function ServicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <SWRProvider fallback={await initialService(id)}>
      <BookingForm serviceId={id} />
    </SWRProvider>
  )
}
