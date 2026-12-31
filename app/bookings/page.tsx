import { BookingsList } from '@/components/bookings-list'

export const metadata = { title: 'My bookings — Ledgerline' }

export default function BookingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight">My bookings</h1>
        <p className="text-muted-foreground">Open any invoice to view or print it.</p>
      </div>
      <BookingsList />
    </div>
  )
}
