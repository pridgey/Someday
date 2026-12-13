// The public gift page talks to the server hooks with plain fetch, never the
// signed-in SDK client, so it behaves the same for everyone who opens a link.
import { PB_URL } from './pocketbase'

export interface PublicItem {
  id: string
  name: string
  /** Major units, as stored. */
  price: number
  category: string
  priority: 'high' | 'medium' | 'low'
  details: string
  links: string[]
  /** Server path of an uploaded photo ('' when none). */
  image: string
  imageUrl: string
  claimed: boolean
  claimedBy: string
  claimedByYou: boolean
}

export interface GiftPageData {
  owner: { name: string }
  currency: string
  items: PublicItem[]
}

export class PublicApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

const TOKEN_PREFIX = 'someday.claims.v1.'

/** Undo tokens for claims made in this browser, by item id. */
export function readClaimTokens(key: string): Record<string, string> {
  try {
    const parsed = JSON.parse(localStorage.getItem(TOKEN_PREFIX + key) || '{}') as unknown
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function writeClaimTokens(key: string, tokens: Record<string, string>): void {
  try {
    if (Object.keys(tokens).length) localStorage.setItem(TOKEN_PREFIX + key, JSON.stringify(tokens))
    else localStorage.removeItem(TOKEN_PREFIX + key)
  } catch {
    // Without storage the claim still counts; it just can't be undone from here later.
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${PB_URL}${path}`, init)
  } catch {
    throw new PublicApiError("Can't reach Someday right now. Check your connection and try again.", 0)
  }
  if (response.status === 204) return undefined as T
  const body = (await response.json().catch(() => null)) as { message?: string } | null
  if (!response.ok) {
    const message =
      response.status === 429
        ? 'Lots of activity right now. Wait a moment and try again.'
        : body?.message || 'Something went wrong. Try again.'
    throw new PublicApiError(message, response.status)
  }
  return body as T
}

export async function fetchGiftPage(key: string, query: URLSearchParams): Promise<GiftPageData> {
  const params = new URLSearchParams()
  for (const name of ['lists', 'max', 'min']) {
    const value = query.get(name)
    if (value) params.set(name, value)
  }
  const tokens = Object.values(readClaimTokens(key))
  const search = params.toString()
  return request<GiftPageData>(`/api/someday/u/${encodeURIComponent(key)}${search ? `?${search}` : ''}`, {
    headers: tokens.length ? { 'X-Someday-Claim-Tokens': tokens.join(',') } : {},
  })
}

export async function claimItem(key: string, itemId: string, name: string): Promise<void> {
  const result = await request<{ token: string }>(`/api/someday/u/${encodeURIComponent(key)}/claims`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId, name: name.trim().slice(0, 60) }),
  })
  writeClaimTokens(key, { ...readClaimTokens(key), [itemId]: result.token })
}

export async function unclaimItem(key: string, itemId: string): Promise<void> {
  const tokens = readClaimTokens(key)
  const token = tokens[itemId]
  if (!token) throw new PublicApiError('This browser didn’t make that claim, so it can’t undo it.', 403)
  await request<void>(`/api/someday/u/${encodeURIComponent(key)}/claims/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
    headers: { 'X-Someday-Claim-Token': token },
  })
  delete tokens[itemId]
  writeClaimTokens(key, tokens)
}

export function publicImageSrc(item: PublicItem, thumb = '400x400'): string {
  if (item.image) return `${PB_URL}${item.image}?thumb=${thumb}`
  return /^https?:\/\//i.test(item.imageUrl) ? item.imageUrl : ''
}
