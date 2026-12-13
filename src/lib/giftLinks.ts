import type { Item, List } from '../types'
import { formatMoney } from './money'

export interface GiftLinkOptions {
  /** List slugs to include, or null for every list (including ones made later). */
  lists: string[] | null
  /** Maximum price in major units, or null for any price. */
  max: number | null
  title: string
}

export const TITLE_MAX = 60

export function cleanTitle(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX)
}

/** The public URL for a gift link. Mirrors the query the server hook reads. */
export function giftLinkUrl(origin: string, shareKey: string, options: GiftLinkOptions): string {
  const params = new URLSearchParams()
  if (options.lists) params.set('lists', options.lists.join(','))
  if (options.max !== null) params.set('max', String(options.max))
  const title = cleanTitle(options.title)
  if (title) params.set('title', title)
  const query = params.toString().replace(/%2C/g, ',')
  return `${origin}/u/${shareKey}${query ? `?${query}` : ''}`
}

/**
 * Whether an item would appear on the link. Keep in step with
 * findPublicItems in pocketbase/pb_hooks/someday_lib.js.
 */
export function itemMatches(item: Item, lists: List[], options: GiftLinkOptions): boolean {
  if (item.status !== 'planned' || item.private) return false
  if (options.lists) {
    const slug = lists.find((list) => list.id === item.listId)?.slug
    if (!slug || !options.lists.includes(slug)) return false
  }
  if (options.max !== null && item.price > options.max * 100) return false
  return true
}

/** "Christmas · Kitchen and Books · under $50" */
export function describeGiftLink(options: GiftLinkOptions, lists: List[], currency: string): string {
  const parts: string[] = []
  const title = cleanTitle(options.title)
  if (title) parts.push(title)
  if (options.lists) {
    const names = options.lists
      .map((slug) => lists.find((list) => list.slug === slug)?.name)
      .filter((name): name is string => Boolean(name))
    parts.push(joinNames(names))
  } else {
    parts.push('All your lists')
  }
  parts.push(options.max === null ? 'any price' : `under ${formatMoney(options.max * 100, currency)}`)
  return parts.join(' · ')
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? 'No lists'
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
