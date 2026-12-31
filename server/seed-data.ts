export interface SeedService {
  slug: string
  name: string
  category: string
  description: string
  durationMinutes: number
  unitLabel: string
  pricePaise: number
  gstRate: number
  sacCode: string
}

export const SEED_SERVICES: SeedService[] = [
  {
    slug: 'deep-home-cleaning',
    name: 'Deep home cleaning',
    category: 'Home',
    description:
      'Two-person crew, kitchen degreasing, bathroom descaling and floor scrubbing for a 2BHK.',
    durationMinutes: 240,
    unitLabel: 'visit',
    pricePaise: 249900,
    gstRate: 18,
    sacCode: '998533',
  },
  {
    slug: 'split-ac-service',
    name: 'Split AC service',
    category: 'Repairs',
    description: 'Jet-wash of indoor and outdoor units, gas pressure check and drain cleaning.',
    durationMinutes: 60,
    unitLabel: 'unit',
    pricePaise: 79900,
    gstRate: 18,
    sacCode: '998719',
  },
  {
    slug: 'plumbing-visit',
    name: 'Plumbing visit',
    category: 'Repairs',
    description: 'Leak tracing, tap and flush repairs. Spare parts billed separately on site.',
    durationMinutes: 45,
    unitLabel: 'visit',
    pricePaise: 44900,
    gstRate: 18,
    sacCode: '995465',
  },
  {
    slug: 'electrical-inspection',
    name: 'Electrical safety inspection',
    category: 'Repairs',
    description: 'Earthing test, MCB and RCCB check, and a written report for your landlord.',
    durationMinutes: 60,
    unitLabel: 'visit',
    pricePaise: 59900,
    gstRate: 18,
    sacCode: '995461',
  },
  {
    slug: 'pest-control',
    name: 'General pest control',
    category: 'Home',
    description: 'Odourless gel and spray treatment for cockroaches and ants, 90-day warranty.',
    durationMinutes: 90,
    unitLabel: 'visit',
    pricePaise: 129900,
    gstRate: 18,
    sacCode: '998531',
  },
  {
    slug: 'gst-return-consult',
    name: 'GST return consultation',
    category: 'Business',
    description: 'One hour with a chartered accountant to review GSTR-1 and GSTR-3B filings.',
    durationMinutes: 60,
    unitLabel: 'hour',
    pricePaise: 199900,
    gstRate: 18,
    sacCode: '998231',
  },
  {
    slug: 'laptop-diagnostics',
    name: 'Laptop diagnostics',
    category: 'Repairs',
    description: 'Hardware and software health check with a written repair estimate.',
    durationMinutes: 30,
    unitLabel: 'device',
    pricePaise: 34900,
    gstRate: 18,
    sacCode: '998713',
  },
  {
    slug: 'personal-training',
    name: 'Personal training session',
    category: 'Wellness',
    description: 'A certified trainer at your home or society gym. Equipment provided.',
    durationMinutes: 60,
    unitLabel: 'session',
    pricePaise: 69900,
    gstRate: 18,
    sacCode: '999723',
  },
  {
    slug: 'airport-transfer',
    name: 'Airport transfer (sedan)',
    category: 'Travel',
    description: 'Door-to-terminal sedan up to 40 km, tolls and parking included.',
    durationMinutes: 90,
    unitLabel: 'trip',
    pricePaise: 115000,
    gstRate: 5,
    sacCode: '996423',
  },
  {
    slug: 'event-photography',
    name: 'Event photography',
    category: 'Events',
    description: 'Three hours of coverage with 150 edited photos delivered within a week.',
    durationMinutes: 180,
    unitLabel: 'booking',
    pricePaise: 450000,
    gstRate: 18,
    sacCode: '998381',
  },
]
