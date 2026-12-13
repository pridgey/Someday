/// <reference path="../pb_data/types.d.ts" />
// Someday public gift pages and claims.
//
//   GET    /api/someday/u/{key}?lists=a,b&max=50&min=0
//            header X-Someday-Claim-Tokens: tokens this browser holds (optional)
//   POST   /api/someday/u/{key}/claims          { itemId, name? } -> { token }
//   DELETE /api/someday/u/{key}/claims/{itemId}  header X-Someday-Claim-Token
//
// Claims live in someday_claims, which has no API rules, so no account (the
// list owner included) can read them except through these routes.

routerAdd('GET', '/api/someday/u/{key}', (e) => {
  const lib = require(`${__hooks}/someday_lib.js`)
  const owner = lib.findOwner(e.app, e.request.pathValue('key'))
  if (!owner) throw new NotFoundError('This link is not active.')

  const url = e.request.url.query()
  const records = lib.findPublicItems(e.app, owner, {
    lists: url.get('lists'),
    max: url.get('max'),
    min: url.get('min'),
  })
  const claims = lib.claimsFor(e.app, records.map((record) => record.id))
  const yours = lib.tokenHashes(e.request.header.get('X-Someday-Claim-Tokens'))

  e.response.header().set('Cache-Control', 'no-store')
  e.response.header().set('X-Robots-Tag', 'noindex')
  return e.json(200, {
    owner: { name: lib.firstName(owner) },
    currency: lib.ownerCurrency(e.app, owner.id),
    items: records.map((record) => lib.publicItem(record, claims[record.id], yours)),
  })
})

routerAdd('POST', '/api/someday/u/{key}/claims', (e) => {
  const lib = require(`${__hooks}/someday_lib.js`)
  const owner = lib.findOwner(e.app, e.request.pathValue('key'))
  if (!owner) throw new NotFoundError('This link is not active.')

  const body = e.requestInfo().body || {}
  const item = lib.findClaimableItem(e.app, owner, body.itemId)
  if (!item) throw new NotFoundError('That item is no longer on this list.')

  const name = String(body.name || '').trim().slice(0, 60)
  const token = $security.randomString(40)

  let existing = null
  try {
    existing = e.app.findFirstRecordByData('someday_claims', 'item', item.id)
  } catch (_) {
    // Not claimed yet.
  }
  if (existing) throw new ApiError(409, 'Someone is already getting this.')

  const claim = new Record(e.app.findCollectionByNameOrId('someday_claims'))
  claim.set('item', item.id)
  claim.set('name', name)
  claim.set('token_hash', lib.hashToken(token))
  try {
    e.app.save(claim)
  } catch (_) {
    // The unique index on item catches a claim that raced this one.
    throw new ApiError(409, 'Someone is already getting this.')
  }
  return e.json(201, { token })
})

routerAdd('DELETE', '/api/someday/u/{key}/claims/{itemId}', (e) => {
  const lib = require(`${__hooks}/someday_lib.js`)
  const owner = lib.findOwner(e.app, e.request.pathValue('key'))
  if (!owner) throw new NotFoundError('This link is not active.')

  const item = lib.findClaimableItem(e.app, owner, e.request.pathValue('itemId'))
  if (!item) throw new NotFoundError('That item is no longer on this list.')

  const token = String(e.request.header.get('X-Someday-Claim-Token') || '')
  let claim
  try {
    claim = e.app.findFirstRecordByData('someday_claims', 'item', item.id)
  } catch (_) {
    return e.noContent(204)
  }
  if (!token || !$security.equal(claim.getString('token_hash'), lib.hashToken(token))) {
    throw new ForbiddenError('Only the person who claimed this can undo it.')
  }
  e.app.delete(claim)
  return e.noContent(204)
})

// Every new account starts with a "General" list.
onRecordAfterCreateSuccess((e) => {
  const lib = require(`${__hooks}/someday_lib.js`)
  lib.ensureGeneralList(e.app, e.record.id)
  return e.next()
}, 'users')

// Bought or received items leave public pages, so their claim ends too.
onRecordAfterUpdateSuccess((e) => {
  if (e.record.getString('status') !== 'planned') {
    try {
      const claim = e.app.findFirstRecordByData('someday_claims', 'item', e.record.id)
      e.app.delete(claim)
    } catch (_) {
      // No claim.
    }
  }
  return e.next()
}, 'someday_items')

// Gift links made before the web app had its own address pointed here. Send them on to
// the same page on the site, query and all.
routerAdd('GET', '/u/{key}', (e) => {
  const query = e.request.url.rawQuery
  const target = 'https://someday.pridgey.dev/u/' + encodeURIComponent(e.request.pathValue('key')) + (query ? '?' + query : '')
  return e.redirect(301, target)
})
