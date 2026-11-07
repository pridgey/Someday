export type Priority = 'high' | 'medium' | 'low'
export type Strategy = 'priority' | 'deadline' | 'balanced'
export type ItemStatus = 'planned' | 'purchased'

export interface Item {
  id: string
  name: string
  price: number
  category: string
  priority: Priority
  targetMonth: string | null
  url: string
  notes: string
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

export type Mode = 'local' | 'cloud'

export interface UserInfo {
  id: string
  email: string
}

export interface ItemInput {
  name: string
  price: number
  category: string
  priority: Priority
  targetMonth: string | null
  url: string
  notes: string
}

export interface SavingInput {
  itemId: string
  amount: number
  date: string
  note: string
}

export interface AppData {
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
