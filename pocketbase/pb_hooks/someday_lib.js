/// <reference path="../pb_data/types.d.ts" />
// Shared helpers for someday.pb.js. Loaded with require() inside each handler,
// because PocketBase runs every handler in its own isolated JS runtime.

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 }
const PUBLIC_FILTER = "user = {:user} && status = 'planned' && private = false"

function newShareKey() {
  return $security.randomStringWithAlphabet(12, ALPHABET)
}

function findOwner(app, key) {
  if (!key || !/^[a-z0-9]{12,32}$/.test(key)) return null
  try {
    return app.findFirstRecordByData('users', 'share_key', key)
  } catch (_) {
    return null
  }
}

function firstName(user) {
  const name = String(user.getString('name') || '').trim()
  if (name) return name.split(/\s+/)[0]
  return ''
}

function ownerCurrency(app, userId) {
  try {
    const settings = app.findFirstRecordByFilter('someday_settings', 'user = {:user}', { user: userId })
    return settings.getString('currency') || 'USD'
  } catch (_) {
    return 'USD'
  }
}

function parseLinks(record) {
  try {
    const raw = record.getString('links')
    const parsed = JSON.parse(raw || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((value) => String(value || '').trim())
      .filter((value) => /^https?:\/\//i.test(value))
      .slice(0, 10)
  } catch (_) {
    return []
  }
}

function splitParam(value) {
  return String(value || '')
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 50)
}

function parseMoney(value) {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : null
}

function hashToken(token) {
  return $security.sha256(String(token))
}

function tokenHashes(header) {
  const hashes = {}
  String(header || '')
    .split(',')
    .map((token) => token.trim())
    .filter((token) => /^[A-Za-z0-9]{20,64}$/.test(token))
    .slice(0, 200)
    .forEach((token) => {
      hashes[hashToken(token)] = true
    })
  return hashes
}

/**
 * Applies a gift link's filters to the owner's public items.
 * `query` has: lists (comma slugs), max, min.
 */
function findPublicItems(app, owner, query) {
  const params = { user: owner.id }
  const clauses = [PUBLIC_FILTER]

  const slugs = splitParam(query.lists)
  if (slugs.length) {
    const lists = app.findRecordsByFilter('someday_lists', 'user = {:user}', '', 0, 0, { user: owner.id })
    const wanted = lists.filter((list) => slugs.indexOf(list.getString('slug')) !== -1)
    if (!wanted.length) return []
    const parts = wanted.map((list, index) => {
      params[`list${index}`] = list.id
      return `list = {:list${index}}`
    })
    clauses.push(`(${parts.join(' || ')})`)
  }

  const max = parseMoney(query.max)
  if (max !== null) {
    params.max = max
    clauses.push('price <= {:max}')
  }
  const min = parseMoney(query.min)
  if (min !== null) {
    params.min = min
    clauses.push('price >= {:min}')
  }

  const records = app.findRecordsByFilter('someday_items', clauses.join(' && '), '-created', 500, 0, params)
  records.sort((a, b) => {
    const pa = PRIORITY_ORDER[a.getString('priority')] ?? 1
    const pb = PRIORITY_ORDER[b.getString('priority')] ?? 1
    return pa - pb
  })
  return records
}

function claimsFor(app, itemIds) {
  const byItem = {}
  if (!itemIds.length) return byItem
  const params = {}
  const parts = itemIds.map((id, index) => {
    params[`i${index}`] = id
    return `item = {:i${index}}`
  })
  const claims = app.findRecordsByFilter('someday_claims', parts.join(' || '), '', 0, 0, params)
  for (const claim of claims) byItem[claim.getString('item')] = claim
  return byItem
}

function publicItem(record, claim, yourHashes) {
  const image = record.getString('image')
  return {
    id: record.id,
    name: record.getString('name'),
    price: record.getFloat('price'),
    category: record.getString('category'),
    priority: record.getString('priority') || 'medium',
    details: record.getString('details'),
    links: parseLinks(record),
    image: image ? `/api/files/${record.collection().id}/${record.id}/${image}` : '',
    imageUrl: record.getString('image_url'),
    claimed: !!claim,
    // Lets other givers see who has it covered ("Mom's getting this").
    claimedBy: claim ? claim.getString('name') : '',
    claimedByYou: !!claim && !!yourHashes[claim.getString('token_hash')],
  }
}

/** Finds an item that may be claimed through this owner's links. */
function findClaimableItem(app, owner, itemId) {
  if (!itemId || typeof itemId !== 'string') return null
  try {
    return app.findFirstRecordByFilter(
      'someday_items',
      `id = {:id} && ${PUBLIC_FILTER}`,
      { id: itemId, user: owner.id },
    )
  } catch (_) {
    return null
  }
}

function ensureGeneralList(app, userId) {
  try {
    return app.findFirstRecordByFilter('someday_lists', 'user = {:user}', { user: userId })
  } catch (_) {
    const list = new Record(app.findCollectionByNameOrId('someday_lists'))
    list.set('user', userId)
    list.set('name', 'General')
    list.set('slug', 'general')
    app.save(list)
    return list
  }
}

module.exports = {
  claimsFor,
  ensureGeneralList,
  findClaimableItem,
  findOwner,
  findPublicItems,
  firstName,
  hashToken,
  newShareKey,
  ownerCurrency,
  publicItem,
  tokenHashes,
}
