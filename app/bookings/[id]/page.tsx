import { Invoice } from '@/components/invoice'

export const metadata = { title: 'Invoice — Ledgerline' }

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <Invoice bookingId={id} />
}
