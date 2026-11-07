import type { AppData, Item, Saving, Settings } from '../types'
import { DEFAULT_SETTINGS } from '../types'
import { makeSampleData } from './sample'

const ITEMS_KEY = 'someday.items.v1'
const SAVINGS_KEY = 'someday.savings.v1'
const SETTINGS_KEY = 'someday.settings.v1'

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be unavailable in private browsing; the app still works for this session.
  }
}

function normalizeItem(raw: Partial<Item>): Item | null {
  if (!raw || typeof raw.name !== 'string' || typeof raw.price !== 'number') return null
  const now = new Date().toISOString()
  return {
    id: String(raw.id || crypto.randomUUID()),
    name: raw.name,
    price: Math.max(0, Math.round(raw.price)),
    category: raw.category || 'Other',
    priority: raw.priority === 'high' || raw.priority === 'low' ? raw.priority : 'medium',
    targetMonth: raw.targetMonth || null,
    url: raw.url || '',
    notes: raw.notes || '',
    status: raw.status === 'purchased' ? 'purchased' : 'planned',
    purchasedOn: raw.purchasedOn || null,
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || now,
  }
}

function normalizeSaving(raw: Partial<Saving>): Saving | null {
  if (!raw || typeof raw.itemId !== 'string' || typeof raw.amount !== 'number') return null
  return {
    id: String(raw.id || crypto.randomUUID()),
    itemId: raw.itemId,
    amount: Math.max(0, Math.round(raw.amount)),
    date: raw.date || new Date().toISOString().slice(0, 10),
    note: raw.note || '',
    createdAt: raw.createdAt || new Date().toISOString(),
  }
}

export function normalizeSettings(raw: Partial<Settings> | null | undefined): Settings {
  if (!raw) return { ...DEFAULT_SETTINGS }
  return {
    name: typeof raw.name === 'string' ? raw.name : '',
    currency: typeof raw.currency === 'string' ? raw.currency : 'USD',
    monthlyBudget:
      typeof raw.monthlyBudget === 'number' ? Math.max(0, Math.round(raw.monthlyBudget)) : 0,
    strategy:
      raw.strategy === 'deadline' || raw.strategy === 'balanced' ? raw.strategy : 'priority',
  }
}

export function readLocalData(): AppData {
  const items = readJSON<Partial<Item>[]>(ITEMS_KEY, [])
    .map(normalizeItem)
    .filter((item): item is Item => Boolean(item))
  const validIds = new Set(items.map((item) => item.id))
  const savings = readJSON<Partial<Saving>[]>(SAVINGS_KEY, [])
    .map(normalizeSaving)
    .filter((entry): entry is Saving => Boolean(entry && validIds.has(entry.itemId)))
  return {
    items,
    savings,
    settings: normalizeSettings(readJSON<Partial<Settings> | null>(SETTINGS_KEY, null)),
  }
}

export function writeLocalData(data: AppData): void {
  writeJSON(ITEMS_KEY, data.items)
  writeJSON(SAVINGS_KEY, data.savings)
  writeJSON(SETTINGS_KEY, data.settings)
}

export function writeLocalItems(items: Item[]): void {
  writeJSON(ITEMS_KEY, items)
}

export function writeLocalSavings(savings: Saving[]): void {
  writeJSON(SAVINGS_KEY, savings)
}

export function writeLocalSettings(settings: Settings): void {
  writeJSON(SETTINGS_KEY, settings)
}

export function clearLocalData(): void {
  try {
    localStorage.removeItem(ITEMS_KEY)
    localStorage.removeItem(SAVINGS_KEY)
    localStorage.removeItem(SETTINGS_KEY)
  } catch {
    // Ignore unavailable storage.
  }
}

export function localItemCount(): number {
  return readLocalData().items.length
}

export function replaceLocalWithSample(): AppData {
  const data = makeSampleData()
  writeLocalData(data)
  return data
}

export interface ExportBundle {
  app: 'someday'
  version: 1
  exportedAt: string
  data: AppData
}

export function makeExport(data: AppData): ExportBundle {
  return {
    app: 'someday',
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  }
}

export function parseImport(raw: string): AppData {
  const parsed = JSON.parse(raw) as unknown
  if (!parsed || typeof parsed !== 'object') throw new Error('That file is not valid JSON.')
  const candidate =
    'data' in parsed && parsed.data && typeof parsed.data === 'object'
      ? (parsed as { data: unknown }).data
      : parsed
  if (!candidate || typeof candidate !== 'object') throw new Error('No app data found in that file.')
  const record = candidate as Partial<AppData>
  if (!Array.isArray(record.items)) throw new Error('No wishlist items found in that file.')
  const items = record.items
    .map((item) => normalizeItem(item as Partial<Item>))
    .filter((item): item is Item => Boolean(item))
  const validIds = new Set(items.map((item) => item.id))
  const savings = Array.isArray(record.savings)
    ? record.savings
        .map((entry) => normalizeSaving(entry as Partial<Saving>))
        .filter((entry): entry is Saving => Boolean(entry && validIds.has(entry.itemId)))
    : []
  return {
    items,
    savings,
    settings: normalizeSettings(record.settings as Partial<Settings> | undefined),
  }
}
