const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000

/** Bookings are scheduled in India Standard Time regardless of server timezone. */
export function nowInIndia(now = Date.now()) {
  const iso = new Date(now + IST_OFFSET_MS).toISOString()
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) }
}

export function addDays(isoDate: string, days: number) {
  const d = new Date(`${isoDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
