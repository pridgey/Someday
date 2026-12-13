import type { AppData, Item, Saving, Settings } from '../types'
import { DEFAULT_SETTINGS } from '../types'

// Someday 1.x kept everything in these keys. 2.0 only reads them once, to
// offer moving that list into an account, and then removes them.
const LEGACY_ITEMS_KEY = 'someday.items.v1'
const LEGACY_SAVINGS_KEY = 'someday.savings.v1'
const LEGACY_SETTINGS_KEY = 'someday.settings.v1'
const LEGACY_URL_KEY = 'someday.pb.url'

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

type LooseItem = Partial<Item> & { url?: string }

function normalizeItem(raw: LooseItem): Item | null {
  if (!raw || typeof raw.name !== 'string' || typeof raw.price !== 'number') return null
  const now = new Date().toISOString()
  const links = Array.isArray(raw.links)
    ? raw.links.map(String)
    : raw.url
      ? [String(raw.url)]
      : []
  const status = raw.status === 'purchased' || raw.status === 'received' ? raw.status : 'planned'
  return {
    id: String(raw.id || crypto.randomUUID()),
    listId: String(raw.listId ?? ''),
    name: raw.name,
    price: Math.max(0, Math.round(raw.price)),
    category: raw.category || 'Other',
    priority: raw.priority === 'high' || raw.priority === 'low' ? raw.priority : 'medium',
    targetMonth: raw.targetMonth || null,
    links: links.filter((link) => /^https?:\/\//i.test(link)),
    details: typeof raw.details === 'string' ? raw.details : '',
    notes: raw.notes || '',
    image: '',
    imageUrl: typeof raw.imageUrl === 'string' ? raw.imageUrl : '',
    // 1.x items were all savings items.
    saving: typeof raw.saving === 'boolean' ? raw.saving : true,
    private: Boolean(raw.private),
    status,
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

function normalizeBundle(items: unknown[], savings: unknown[]): Pick<AppData, 'items' | 'savings'> {
  const normalizedItems = items
    .map((item) => normalizeItem(item as LooseItem))
    .filter((item): item is Item => Boolean(item))
  const validIds = new Set(normalizedItems.map((item) => item.id))
  const normalizedSavings = savings
    .map((entry) => normalizeSaving(entry as Partial<Saving>))
    .filter((entry): entry is Saving => Boolean(entry && validIds.has(entry.itemId)))
  return { items: normalizedItems, savings: normalizedSavings }
}

// ---------------------------------------------------------------- 1.x browser data

export interface LegacyData {
  items: Item[]
  savings: Saving[]
  settings: Settings | null
}

export function readLegacyData(): LegacyData {
  const bundle = normalizeBundle(
    readJSON<unknown[]>(LEGACY_ITEMS_KEY, []),
    readJSON<unknown[]>(LEGACY_SAVINGS_KEY, []),
  )
  const rawSettings = readJSON<Partial<Settings> | null>(LEGACY_SETTINGS_KEY, null)
  return { ...bundle, settings: rawSettings ? normalizeSettings(rawSettings) : null }
}

export function clearLegacyData(): void {
  try {
    for (const key of [LEGACY_ITEMS_KEY, LEGACY_SAVINGS_KEY, LEGACY_SETTINGS_KEY, LEGACY_URL_KEY]) {
      localStorage.removeItem(key)
    }
  } catch {
    // Ignore unavailable storage.
  }
}

// ---------------------------------------------------------------- backups

export interface ExportBundle {
  app: 'someday'
  version: 2
  exportedAt: string
  data: AppData
}

export function makeExport(data: AppData): ExportBundle {
  return { app: 'someday', version: 2, exportedAt: new Date().toISOString(), data }
}

export interface ParsedImport extends Pick<AppData, 'items' | 'savings'> {
  /** 2.0 backups carry their lists; 1.x backups don't. */
  lists: Array<{ id: string; name: string }>
  settings: Settings | null
}

/** Reads a 1.x or 2.0 backup file. */
export function parseImport(raw: string): ParsedImport {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('That file is not valid JSON.')
  }
  if (!parsed || typeof parsed !== 'object') throw new Error('That file is not valid JSON.')
  const candidate =
    'data' in parsed && parsed.data && typeof parsed.data === 'object'
      ? (parsed as { data: unknown }).data
      : parsed
  const record = candidate as { items?: unknown; savings?: unknown; settings?: unknown; lists?: unknown }
  if (!Array.isArray(record.items)) throw new Error('No wishlist items found in that file.')
  const bundle = normalizeBundle(record.items, Array.isArray(record.savings) ? record.savings : [])
  const lists = Array.isArray(record.lists)
    ? record.lists
        .filter((list): list is { id: unknown; name: unknown } => Boolean(list) && typeof list === 'object')
        .map((list) => ({ id: String(list.id ?? ''), name: String(list.name ?? '').trim().slice(0, 60) }))
        .filter((list) => list.id && list.name)
    : []
  return {
    ...bundle,
    lists,
    settings: record.settings ? normalizeSettings(record.settings as Partial<Settings>) : null,
  }
}
