import PocketBase, { ClientResponseError, type RecordModel, type RecordSubscription } from 'pocketbase'
import type {
  AppData,
  Item,
  ItemInput,
  ItemPatch,
  List,
  Saving,
  SavingInput,
  Settings,
  UserInfo,
} from '../types'
import { DEFAULT_SETTINGS } from '../types'
import { monthKeyToPBDate, pbDateToMonthKey } from './dates'
import { normalizeSettings } from './storage'

export const PB_URL = (
  (import.meta.env.VITE_PB_URL as string | undefined) || 'https://someday.pockethost.io'
).replace(/\/+$/, '')

export const pb = new PocketBase(PB_URL)
pb.autoCancellation(false)

const USERS = 'users'
const ITEMS = 'someday_items'
const LISTS = 'someday_lists'
const SAVINGS = 'someday_savings'
const SETTINGS = 'someday_settings'

const SHARE_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'

// ---------------------------------------------------------------- mapping

export function mapUser(record: RecordModel | null | undefined): UserInfo | null {
  if (!record) return null
  return {
    id: record.id,
    email: String(record.email ?? ''),
    name: String(record.name ?? ''),
    shareKey: String(record.share_key ?? ''),
  }
}

function parseLinks(value: unknown): string[] {
  let raw = value
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      raw = []
    }
  }
  if (!Array.isArray(raw)) return []
  return raw.map((entry) => String(entry ?? '').trim()).filter((entry) => /^https?:\/\//i.test(entry))
}

export function mapItem(record: RecordModel): Item {
  const status = record.status === 'purchased' || record.status === 'received' ? record.status : 'planned'
  return {
    id: record.id,
    listId: String(record.list ?? ''),
    name: String(record.name ?? 'Untitled'),
    price: Math.max(0, Math.round(Number(record.price ?? 0) * 100)),
    category: String(record.category || 'Other'),
    priority: record.priority === 'high' || record.priority === 'low' ? record.priority : 'medium',
    targetMonth: pbDateToMonthKey(record.target_month),
    links: parseLinks(record.links),
    details: String(record.details ?? ''),
    notes: String(record.notes ?? ''),
    image: String(record.image ?? ''),
    imageUrl: String(record.image_url ?? ''),
    saving: Boolean(record.saving),
    private: Boolean(record.private),
    status,
    purchasedOn: record.purchased_on ? String(record.purchased_on).slice(0, 10) : null,
    createdAt: String(record.created ?? new Date().toISOString()),
    updatedAt: String(record.updated ?? record.created ?? new Date().toISOString()),
  }
}

export function mapList(record: RecordModel): List {
  return {
    id: record.id,
    name: String(record.name ?? 'Untitled'),
    slug: String(record.slug ?? ''),
    createdAt: String(record.created ?? new Date().toISOString()),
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

export function mapSettings(record: RecordModel): Settings {
  return normalizeSettings({
    name: String(record.name ?? ''),
    currency: String(record.currency ?? 'USD'),
    monthlyBudget: Math.max(0, Math.round(Number(record.monthly_budget ?? 0) * 100)),
    strategy:
      record.strategy === 'deadline' || record.strategy === 'balanced' ? record.strategy : 'priority',
  })
}

/** URL for an item's uploaded image, or its image URL, or ''. */
export function itemImageSrc(item: Pick<Item, 'id' | 'image' | 'imageUrl'>, thumb = '400x400'): string {
  if (item.image) {
    const base = `${PB_URL}/api/files/${ITEMS}/${item.id}/${encodeURIComponent(item.image)}`
    return thumb ? `${base}?thumb=${thumb}` : base
  }
  return /^https?:\/\//i.test(item.imageUrl) ? item.imageUrl : ''
}

// ---------------------------------------------------------------- auth

export function currentUser(): UserInfo | null {
  return pb.authStore.isValid ? mapUser(pb.authStore.record) : null
}

export async function signIn(email: string, password: string): Promise<UserInfo> {
  await pb.collection(USERS).authWithPassword(email.trim(), password)
  const user = currentUser()
  if (!user) throw new Error('Signed in, but no account came back.')
  return user
}

export async function signUp(name: string, email: string, password: string): Promise<UserInfo> {
  await pb.collection(USERS).create({
    name: name.trim(),
    email: email.trim(),
    password,
    passwordConfirm: password,
  })
  return signIn(email, password)
}

export async function requestPasswordReset(email: string): Promise<void> {
  await pb.collection(USERS).requestPasswordReset(email.trim())
}

/** Validates the saved session. Returns null when it is no longer valid. */
export async function refreshSession(): Promise<UserInfo | null> {
  if (!pb.authStore.isValid) return null
  try {
    await pb.collection(USERS).authRefresh()
    return currentUser()
  } catch (error) {
    const status = (error as { status?: number }).status
    if (status === 401 || status === 403 || status === 404) {
      pb.authStore.clear()
      return null
    }
    // Offline or the server is unreachable: keep the saved session for now.
    return currentUser()
  }
}

export function signOut(): void {
  pb.realtime.unsubscribe()
  pb.authStore.clear()
}

export async function updateUser(
  userId: string,
  patch: { name?: string; shareKey?: string },
): Promise<UserInfo> {
  const payload: Record<string, unknown> = {}
  if (patch.name !== undefined) payload.name = patch.name.trim()
  if (patch.shareKey !== undefined) payload.share_key = patch.shareKey
  const record = await pb.collection(USERS).update(userId, payload)
  // Keep the auth store's copy of the record in step.
  pb.authStore.save(pb.authStore.token, record)
  const user = mapUser(record)
  if (!user) throw new Error('Could not update your account.')
  return user
}

export async function changePassword(
  user: UserInfo,
  oldPassword: string,
  password: string,
): Promise<void> {
  await pb.collection(USERS).update(user.id, { oldPassword, password, passwordConfirm: password })
  // Changing the password invalidates the current token.
  await pb.collection(USERS).authWithPassword(user.email, password)
}

export function newShareKey(): string {
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => SHARE_ALPHABET[byte % SHARE_ALPHABET.length]).join('')
}

// ---------------------------------------------------------------- data

export async function loadAll(userId: string): Promise<AppData & { settingsRecordId: string | null }> {
  const [listRecords, itemRecords, savingRecords] = await Promise.all([
    pb.collection(LISTS).getFullList({ sort: 'created' }),
    pb.collection(ITEMS).getFullList({ sort: 'created' }),
    pb.collection(SAVINGS).getFullList({ sort: '-date,-created' }),
  ])
  let settings = { ...DEFAULT_SETTINGS }
  let settingsRecordId: string | null = null
  try {
    const record = await pb.collection(SETTINGS).getFirstListItem(pb.filter('user = {:user}', { user: userId }))
    settings = mapSettings(record)
    settingsRecordId = record.id
  } catch {
    // Defaults until the first save.
  }
  return {
    lists: listRecords.map(mapList),
    items: itemRecords.map(mapItem),
    savings: savingRecords.map(mapSaving),
    settings,
    settingsRecordId,
  }
}

export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
  return slug || 'list'
}

export function uniqueSlug(name: string, taken: string[], ignore = ''): string {
  const used = new Set(taken.filter((slug) => slug !== ignore))
  const base = slugify(name)
  if (!used.has(base)) return base
  for (let n = 2; ; n += 1) {
    const candidate = `${base}-${n}`
    if (!used.has(candidate)) return candidate
  }
}

export async function createList(userId: string, name: string, slug: string): Promise<List> {
  return mapList(await pb.collection(LISTS).create({ user: userId, name: name.trim(), slug }))
}

export async function updateList(id: string, name: string, slug: string): Promise<List> {
  return mapList(await pb.collection(LISTS).update(id, { name: name.trim(), slug }))
}

export async function deleteList(id: string): Promise<void> {
  await pb.collection(LISTS).delete(id)
}

function itemPayload(input: ItemPatch | ItemInput, userId: string): Record<string, unknown> {
  const payload: Record<string, unknown> = { user: userId }
  const value = input as ItemPatch
  if (value.name !== undefined) payload.name = value.name
  if (value.price !== undefined) payload.price = value.price / 100
  if (value.category !== undefined) payload.category = value.category
  if (value.priority !== undefined) payload.priority = value.priority
  if (value.targetMonth !== undefined) payload.target_month = monthKeyToPBDate(value.targetMonth)
  if (value.links !== undefined) payload.links = value.links.filter((link) => /^https?:\/\//i.test(link))
  if (value.listId !== undefined) payload.list = value.listId
  if (value.details !== undefined) payload.details = value.details
  if (value.notes !== undefined) payload.notes = value.notes
  if (value.imageUrl !== undefined) payload.image_url = value.imageUrl
  if (value.imageFile !== undefined) payload.image = value.imageFile ?? null
  if (value.saving !== undefined) payload.saving = value.saving
  if (value.private !== undefined) payload.private = value.private
  if (value.status !== undefined) payload.status = value.status
  if (value.purchasedOn !== undefined) {
    payload.purchased_on = value.purchasedOn ? `${value.purchasedOn} 12:00:00.000Z` : ''
  }
  return payload
}

export async function createItem(userId: string, input: ItemInput & { listId: string }): Promise<Item> {
  const record = await pb.collection(ITEMS).create({
    ...itemPayload(input, userId),
    status: 'planned',
  })
  return mapItem(record)
}

export async function updateItem(userId: string, id: string, patch: ItemPatch): Promise<Item> {
  return mapItem(await pb.collection(ITEMS).update(id, itemPayload(patch, userId)))
}

export async function deleteItem(id: string): Promise<void> {
  const related = await pb.collection(SAVINGS).getFullList({ filter: pb.filter('item = {:item}', { item: id }) })
  await Promise.all(related.map((record) => pb.collection(SAVINGS).delete(record.id)))
  await pb.collection(ITEMS).delete(id)
}

export async function createSaving(userId: string, input: SavingInput): Promise<Saving> {
  const record = await pb.collection(SAVINGS).create({
    user: userId,
    item: input.itemId,
    amount: input.amount / 100,
    date: input.date ? `${input.date} 12:00:00.000Z` : '',
    note: input.note,
  })
  return mapSaving(record)
}

export async function deleteSaving(id: string): Promise<void> {
  await pb.collection(SAVINGS).delete(id)
}

export async function saveSettings(
  userId: string,
  settings: Settings,
  recordId: string | null,
): Promise<string> {
  const payload = {
    user: userId,
    name: settings.name,
    currency: settings.currency,
    monthly_budget: settings.monthlyBudget / 100,
    strategy: settings.strategy,
  }
  if (recordId) return (await pb.collection(SETTINGS).update(recordId, payload)).id
  return (await pb.collection(SETTINGS).create(payload)).id
}

/** Copies a 1.x browser list or a backup file into the account. */
/**
 * PocketBase limits how fast one client can create records (20 per 5 s by
 * default), so bulk work waits and retries instead of failing halfway.
 */
async function patiently<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run()
    } catch (error) {
      if (!(error instanceof ClientResponseError) || error.status !== 429 || attempt >= 8) throw error
      await new Promise((resolve) => setTimeout(resolve, 1200 + attempt * 600))
    }
  }
}

export async function importData(
  userId: string,
  data: Pick<AppData, 'items' | 'savings'>,
  listFor: (item: Item) => string,
): Promise<{ items: number; savings: number }> {
  const idMap = new Map<string, string>()
  for (const item of data.items) {
    const created = await patiently(() => createItem(userId, {
      name: item.name,
      price: item.price,
      category: item.category,
      priority: item.priority,
      targetMonth: item.targetMonth,
      links: item.links,
      notes: item.notes,
      details: item.details,
      imageUrl: item.imageUrl,
      saving: item.saving,
      private: item.private,
      listId: listFor(item),
    }))
    if (item.status !== 'planned') {
      await patiently(() => updateItem(userId, created.id, { status: item.status, purchasedOn: item.purchasedOn }))
    }
    idMap.set(item.id, created.id)
  }
  let savings = 0
  for (const entry of data.savings) {
    const itemId = idMap.get(entry.itemId)
    if (!itemId) continue
    await patiently(() => createSaving(userId, { itemId, amount: entry.amount, date: entry.date, note: entry.note }))
    savings += 1
  }
  return { items: idMap.size, savings }
}

// ---------------------------------------------------------------- realtime

export interface RealtimeHandlers {
  item: (action: string, item: Item) => void
  list: (action: string, list: List) => void
  saving: (action: string, saving: Saving) => void
  settings: (action: string, settings: Settings, recordId: string) => void
}

/** Subscribes to the signed-in user's records. Returns an unsubscribe function. */
export async function subscribe(handlers: RealtimeHandlers): Promise<() => void> {
  const offs = await Promise.all([
    pb.collection(ITEMS).subscribe('*', (event: RecordSubscription) => handlers.item(event.action, mapItem(event.record))),
    pb.collection(LISTS).subscribe('*', (event: RecordSubscription) => handlers.list(event.action, mapList(event.record))),
    pb.collection(SAVINGS).subscribe('*', (event: RecordSubscription) =>
      handlers.saving(event.action, mapSaving(event.record)),
    ),
    pb.collection(SETTINGS).subscribe('*', (event: RecordSubscription) =>
      handlers.settings(event.action, mapSettings(event.record), event.record.id),
    ),
  ])
  return () => {
    for (const off of offs) void off().catch(() => undefined)
  }
}

// ---------------------------------------------------------------- errors

export function friendlyError(error: unknown): string {
  if (!error) return 'Something went wrong.'
  if (typeof error === 'string') return error
  if (error instanceof Error) {
    const withResponse = error as Error & {
      status?: number
      url?: string
      response?: { data?: Record<string, { message?: string; code?: string }>; message?: string }
    }
    const status = withResponse.status
    const data = withResponse.response?.data
    if (status === 0 || error.message === 'Failed to fetch' || error.name === 'TypeError') {
      return "Can't reach Someday right now. Check your connection and try again."
    }
    if (status === 400 && withResponse.url?.includes('auth-with-password')) {
      return 'That email and password don’t match an account.'
    }
    if (data && typeof data === 'object') {
      const [field, detail] = Object.entries(data)[0] ?? []
      if (field === 'email' && detail?.code === 'validation_not_unique') {
        return 'There’s already an account with that email. Try signing in.'
      }
      if (field === 'oldPassword') return 'Your current password isn’t right.'
      if (detail?.message) return field ? `${humanField(field)}: ${detail.message}` : detail.message
    }
    if (status === 429) return 'Too many tries. Wait a moment and try again.'
    if (withResponse.response?.message) return withResponse.response.message
    if (error.message) return error.message
  }
  return 'Something went wrong. Try again.'
}

function humanField(field: string): string {
  const names: Record<string, string> = {
    password: 'Password',
    passwordConfirm: 'Password',
    email: 'Email',
    name: 'Name',
    list: 'List',
    slug: 'List name',
    price: 'Price',
    image: 'Image',
    image_url: 'Image URL',
  }
  return names[field] ?? field.replace(/_/g, ' ')
}
