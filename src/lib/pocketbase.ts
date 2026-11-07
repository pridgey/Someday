import PocketBase, { type RecordModel } from 'pocketbase'
import type { AppData, Item, Saving, Settings, UserInfo } from '../types'
import { DEFAULT_SETTINGS } from '../types'
import { monthKeyToPBDate, pbDateToMonthKey } from './dates'
import { normalizeSettings } from './storage'

const URL_KEY = 'someday.pb.url'
const USERS = 'users'
const ITEMS = 'someday_items'
const SAVINGS = 'someday_savings'
const SETTINGS = 'someday_settings'

let client: PocketBase | null = null
let clientUrl = ''

export function normalizeUrl(input: string): string {
  let url = input.trim()
  if (!url) throw new Error('Enter your PocketBase URL.')
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`
  url = url.replace(/\/+$/, '')
  try {
    const parsed = new URL(url)
    if (!parsed.hostname) throw new Error('bad host')
  } catch {
    throw new Error('That does not look like a valid URL.')
  }
  return url
}

export function getStoredUrl(): string {
  try {
    return localStorage.getItem(URL_KEY) ?? ''
  } catch {
    return ''
  }
}

export function storeUrl(url: string): void {
  try {
    localStorage.setItem(URL_KEY, url)
  } catch {
    // Ignore unavailable storage.
  }
}

export function clearStoredUrl(): void {
  try {
    localStorage.removeItem(URL_KEY)
  } catch {
    // Ignore unavailable storage.
  }
}

export function getClient(url: string): PocketBase {
  const normalized = normalizeUrl(url)
  if (client && clientUrl === normalized) return client
  client = new PocketBase(normalized)
  client.autoCancellation(false)
  clientUrl = normalized
  return client
}

export function currentClient(): PocketBase | null {
  return client
}

export function userInfo(pb: PocketBase): UserInfo | null {
  if (!pb.authStore.isValid || !pb.authStore.record) return null
  const record = pb.authStore.record
  return {
    id: record.id,
    email: String(record.email ?? ''),
  }
}

export async function authenticate(
  url: string,
  email: string,
  password: string,
  createAccount = false,
  name = '',
): Promise<{ pb: PocketBase; user: UserInfo }> {
  const pb = getClient(url)
  if (createAccount) {
    await pb.collection(USERS).create({
      email: email.trim(),
      password,
      passwordConfirm: password,
      name: name.trim(),
    })
  }
  await pb.collection(USERS).authWithPassword(email.trim(), password)
  const user = userInfo(pb)
  if (!user) throw new Error('Signed in, but no account was returned.')
  storeUrl(clientUrl)
  return { pb, user }
}

export function clearSession(): void {
  if (client) client.authStore.clear()
  clearStoredUrl()
}

export async function restoreSession(): Promise<{ pb: PocketBase; user: UserInfo } | null> {
  const url = getStoredUrl()
  if (!url) return null
  try {
    const pb = getClient(url)
    if (!pb.authStore.isValid) return null
    const user = userInfo(pb)
    if (!user) return null
    // Validate the token against the server before entering cloud mode.
    await pb.collection(USERS).authRefresh()
    const refreshed = userInfo(pb)
    return refreshed ? { pb, user: refreshed } : null
  } catch {
    return null
  }
}

export function mapItem(record: RecordModel): Item {
  return {
    id: record.id,
    name: String(record.name ?? 'Untitled'),
    price: Math.max(0, Math.round(Number(record.price ?? 0) * 100)),
    category: String(record.category ?? 'Other'),
    priority:
      record.priority === 'high' || record.priority === 'low' ? record.priority : 'medium',
    targetMonth: pbDateToMonthKey(record.target_month),
    url: String(record.url ?? ''),
    notes: String(record.notes ?? ''),
    status: record.status === 'purchased' ? 'purchased' : 'planned',
    purchasedOn: record.purchased_on ? String(record.purchased_on).slice(0, 10) : null,
    createdAt: String(record.created ?? new Date().toISOString()),
    updatedAt: String(record.updated ?? record.created ?? new Date().toISOString()),
  }
}

export function mapSaving(record: RecordModel): Saving {
  return {
    id: record.id,
    itemId: String(record.item ?? ''),
    amount: Math.max(0, Math.round(Number(record.amount ?? 0) * 100)),
    date: record.date ? String(record.date).slice(0, 10) : String(record.created ?? '').slice(0, 10),
    note: String(record.note ?? ''),
    createdAt: String(record.created ?? new Date().toISOString()),
  }
}

function mapSettings(record: RecordModel): Settings {
  return normalizeSettings({
    name: String(record.name ?? ''),
    currency: String(record.currency ?? 'USD'),
    monthlyBudget: Math.max(0, Math.round(Number(record.monthly_budget ?? 0) * 100)),
    strategy:
      record.strategy === 'deadline' || record.strategy === 'balanced'
        ? record.strategy
        : 'priority',
  })
}

export async function loadCloudData(
  pb: PocketBase,
  user: UserInfo,
): Promise<AppData & { settingsRecordId: string | null }> {
  const [itemRecords, savingRecords] = await Promise.all([
    pb.collection(ITEMS).getFullList({ sort: 'created' }),
    pb.collection(SAVINGS).getFullList({ sort: '-date,-created' }),
  ])
  let settings = { ...DEFAULT_SETTINGS }
  let settingsRecordId: string | null = null
  try {
    const record = await pb.collection(SETTINGS).getFirstListItem(
      pb.filter('user = {:user}', { user: user.id }),
    )
    settings = mapSettings(record)
    settingsRecordId = record.id
  } catch {
    // A settings record is optional; defaults are used until the first save.
  }
  return {
    items: itemRecords.map(mapItem),
    savings: savingRecords.map(mapSaving),
    settings,
    settingsRecordId,
  }
}

export interface CloudCounts {
  items: number
  savings: number
}

export async function cloudCounts(pb: PocketBase, user: UserInfo): Promise<CloudCounts> {
  const [items, savings] = await Promise.all([
    pb.collection(ITEMS).getList(1, 1, { filter: pb.filter('user = {:user}', { user: user.id }) }),
    pb
      .collection(SAVINGS)
      .getList(1, 1, { filter: pb.filter('user = {:user}', { user: user.id }) }),
  ])
  return { items: items.totalItems, savings: savings.totalItems }
}

function itemPayload(input: Omit<Item, 'id' | 'createdAt' | 'updatedAt'> | Partial<Item>, userId: string) {
  const payload: Record<string, unknown> = { user: userId }
  if (input.name !== undefined) payload.name = input.name
  if (input.price !== undefined) payload.price = input.price / 100
  if (input.category !== undefined) payload.category = input.category
  if (input.priority !== undefined) payload.priority = input.priority
  if (input.targetMonth !== undefined) payload.target_month = monthKeyToPBDate(input.targetMonth)
  if (input.url !== undefined) payload.url = input.url
  if (input.notes !== undefined) payload.notes = input.notes
  if (input.status !== undefined) payload.status = input.status
  if (input.purchasedOn !== undefined) {
    payload.purchased_on = input.purchasedOn ? `${input.purchasedOn} 12:00:00.000Z` : ''
  }
  return payload
}

export async function createCloudItem(
  pb: PocketBase,
  user: UserInfo,
  input: Omit<Item, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<Item> {
  const record = await pb.collection(ITEMS).create(itemPayload(input, user.id))
  return mapItem(record)
}

export async function updateCloudItem(
  pb: PocketBase,
  user: UserInfo,
  id: string,
  patch: Partial<Item>,
): Promise<Item> {
  const record = await pb.collection(ITEMS).update(id, itemPayload(patch, user.id))
  return mapItem(record)
}

export async function deleteCloudItem(pb: PocketBase, id: string): Promise<void> {
  const related = await pb.collection(SAVINGS).getFullList({ filter: pb.filter('item = {:item}', { item: id }) })
  await Promise.all(related.map((record) => pb.collection(SAVINGS).delete(record.id)))
  await pb.collection(ITEMS).delete(id)
}

export async function createCloudSaving(
  pb: PocketBase,
  user: UserInfo,
  input: Omit<Saving, 'id' | 'createdAt'>,
): Promise<Saving> {
  const record = await pb.collection(SAVINGS).create({
    user: user.id,
    item: input.itemId,
    amount: input.amount / 100,
    date: input.date ? `${input.date} 12:00:00.000Z` : '',
    note: input.note,
  })
  return mapSaving(record)
}

export async function deleteCloudSaving(pb: PocketBase, id: string): Promise<void> {
  await pb.collection(SAVINGS).delete(id)
}

export async function saveCloudSettings(
  pb: PocketBase,
  user: UserInfo,
  settings: Settings,
  recordId: string | null,
): Promise<string> {
  const payload = {
    user: user.id,
    name: settings.name,
    currency: settings.currency,
    monthly_budget: settings.monthlyBudget / 100,
    strategy: settings.strategy,
  }
  if (recordId) {
    const updated = await pb.collection(SETTINGS).update(recordId, payload)
    return updated.id
  }
  const created = await pb.collection(SETTINGS).create(payload)
  return created.id
}

export async function copyLocalDataToCloud(
  pb: PocketBase,
  user: UserInfo,
  data: AppData,
): Promise<{ items: number; savings: number }> {
  const itemIdMap = new Map<string, string>()
  for (const item of data.items) {
    const created = await createCloudItem(pb, user, {
      name: item.name,
      price: item.price,
      category: item.category,
      priority: item.priority,
      targetMonth: item.targetMonth,
      url: item.url,
      notes: item.notes,
      status: item.status,
      purchasedOn: item.purchasedOn,
    })
    itemIdMap.set(item.id, created.id)
  }
  for (const entry of data.savings) {
    const cloudItemId = itemIdMap.get(entry.itemId)
    if (!cloudItemId) continue
    await createCloudSaving(pb, user, {
      itemId: cloudItemId,
      amount: entry.amount,
      date: entry.date,
      note: entry.note,
    })
  }
  await saveCloudSettings(pb, user, data.settings, null)
  return { items: data.items.length, savings: data.savings.length }
}

export function friendlyError(error: unknown): string {
  if (!error) return 'Something went wrong.'
  if (typeof error === 'string') return error
  if (error instanceof Error) {
    const withResponse = error as Error & {
      status?: number
      response?: { data?: Record<string, { message?: string }>; message?: string }
    }
    const status = withResponse.status
    if (status === 401) return 'Email or password is incorrect.'
    if (status === 404) {
      return 'PocketBase answered, but the Someday collections were not found. Run the setup script or check the URL.'
    }
    const data = withResponse.response?.data
    if (data && typeof data === 'object') {
      const first = Object.values(data)[0]
      if (first?.message) return first.message
    }
    if (withResponse.response?.message) return withResponse.response.message
    if (error.message === 'Failed to fetch' || error.name === 'TypeError') {
      return 'Could not reach PocketBase. Check the URL, your connection, and the instance CORS settings.'
    }
    if (error.message) return error.message
  }
  return 'Could not reach PocketBase. Check the URL and try again.'
}
