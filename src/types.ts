export type Priority = 'high' | 'medium' | 'low'
export type Strategy = 'priority' | 'deadline' | 'balanced'
export type ItemStatus = 'planned' | 'purchased' | 'received'

export interface List {
  id: string
  name: string
  slug: string
  createdAt: string
}

export interface Item {
  id: string
  listId: string
  name: string
  /** Integer cents. */
  price: number
  category: string
  priority: Priority
  targetMonth: string | null
  /** Where to buy it (http/https URLs). */
  links: string[]
  /** Shown to people who open a gift link. */
  details: string
  /** Private to the owner. */
  notes: string
  /** Uploaded image filename ('' when none). */
  image: string
  /** Image URL used when nothing is uploaded. */
  imageUrl: string
  saving: boolean
  private: boolean
  status: ItemStatus
  purchasedOn: string | null
  createdAt: string
  updatedAt: string
}

export interface Saving {
  id: string
  itemId: string
  amount: number
  date: string
  note: string
  createdAt: string
}

export interface Settings {
  name: string
  currency: string
  monthlyBudget: number
  strategy: Strategy
}

export interface UserInfo {
  id: string
  email: string
  name: string
  shareKey: string
}

export interface ItemInput {
  name: string
  price: number
  category: string
  priority: Priority
  targetMonth: string | null
  links: string[]
  notes: string
  listId?: string
  details?: string
  imageUrl?: string
  /** A new upload, or null to remove the current image. */
  imageFile?: File | null
  saving?: boolean
  private?: boolean
}

export type ItemPatch = Partial<Omit<Item, 'id' | 'createdAt' | 'updatedAt'>> & {
  imageFile?: File | null
}

export interface SavingInput {
  itemId: string
  amount: number
  date: string
  note: string
}

export interface AppData {
  lists: List[]
  items: Item[]
  savings: Saving[]
  settings: Settings
}

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  currency: 'USD',
  monthlyBudget: 0,
  strategy: 'priority',
}

export const CATEGORIES = [
  'Tech',
  'Home',
  'Travel',
  'Style',
  'Hobby',
  'Wellness',
  'Other',
] as const

export const CURRENCIES = [
  { code: 'USD', label: 'US Dollar' },
  { code: 'EUR', label: 'Euro' },
  { code: 'GBP', label: 'British Pound' },
  { code: 'CAD', label: 'Canadian Dollar' },
  { code: 'AUD', label: 'Australian Dollar' },
  { code: 'NZD', label: 'New Zealand Dollar' },
  { code: 'JPY', label: 'Japanese Yen' },
  { code: 'INR', label: 'Indian Rupee' },
  { code: 'SEK', label: 'Swedish Krona' },
  { code: 'CHF', label: 'Swiss Franc' },
  { code: 'BRL', label: 'Brazilian Real' },
] as const
