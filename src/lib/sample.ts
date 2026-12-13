import type { AppData, Item, Saving } from '../types'
import { addMonths, currentMonthKey, todayISO } from './dates'

const uid = () => crypto.randomUUID()
const now = new Date().toISOString()

function item(
  name: string,
  price: number,
  category: string,
  priority: Item['priority'],
  targetOffset: number | null,
  notes: string,
  createdDaysAgo: number,
): Item {
  const createdAt = new Date(Date.now() - createdDaysAgo * 86_400_000).toISOString()
  return {
    id: uid(),
    name,
    price,
    category,
    priority,
    targetMonth: targetOffset === null ? null : addMonths(currentMonthKey(), targetOffset),
    listId: '',
    links: [],
    details: '',
    notes,
    image: '',
    imageUrl: '',
    saving: true,
    private: false,
    status: 'planned',
    purchasedOn: null,
    createdAt,
    updatedAt: createdAt,
  }
}

export function makeSampleData(): AppData {
  const laptop = item(
    'MacBook Pro 14"',
    249900,
    'Tech',
    'high',
    4,
    'The 24 GB model, for design work and writing away from my desk.',
    62,
  )
  const trip = item(
    'Copenhagen in spring',
    180000,
    'Travel',
    'high',
    8,
    'Flights, a small apartment for a week, and enough left over for good coffee.',
    48,
  )
  const chair = item(
    'Lounge chair',
    115000,
    'Home',
    'medium',
    10,
    'A proper reading chair for the corner by the window.',
    31,
  )
  const espresso = item(
    'Espresso machine',
    65000,
    'Home',
    'medium',
    null,
    'Something simple and repairable. No pods.',
    19,
  )
  const headphones = item(
    'Noise-cancelling headphones',
    34900,
    'Tech',
    'low',
    null,
    'For trains and noisy cafés.',
    12,
  )
  const course = item(
    'Ceramics course',
    18000,
    'Hobby',
    'low',
    null,
    'Six Tuesday evenings. Make a few lopsided mugs.',
    4,
  )

  const savings: Saving[] = [
    {
      id: uid(),
      itemId: laptop.id,
      amount: 50000,
      date: todayISO(),
      note: 'Monthly transfer',
      createdAt: now,
    },
    {
      id: uid(),
      itemId: laptop.id,
      amount: 45000,
      date: new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10),
      note: 'Monthly transfer',
      createdAt: now,
    },
    {
      id: uid(),
      itemId: trip.id,
      amount: 40000,
      date: new Date(Date.now() - 8 * 86_400_000).toISOString().slice(0, 10),
      note: 'Trip fund',
      createdAt: now,
    },
    {
      id: uid(),
      itemId: chair.id,
      amount: 10000,
      date: new Date(Date.now() - 21 * 86_400_000).toISOString().slice(0, 10),
      note: 'First little bit',
      createdAt: now,
    },
    {
      id: uid(),
      itemId: headphones.id,
      amount: 34900,
      date: new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10),
      note: 'Bought at last — saved up in full',
      createdAt: now,
    },
  ]

  return {
    lists: [],
    items: [laptop, trip, chair, espresso, headphones, course],
    savings,
    settings: {
      name: '',
      currency: 'USD',
      monthlyBudget: 45000,
      strategy: 'priority',
    },
  }
}
