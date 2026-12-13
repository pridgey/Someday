#!/usr/bin/env node
/**
 * Integration test for Someday's PocketBase migrations and hooks.
 *
 *   npm run test:backend
 *
 * 1. Boots a throwaway PocketBase holding only the 1.x schema, then adds a 1.x user and item.
 * 2. Restarts it with the 2.0 migrations and hooks, and checks the backfill.
 * 3. Exercises lists, rules, the public gift route, and claims.
 */
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import PocketBase from 'pocketbase'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const script = join(root, 'scripts', 'dev-pocketbase.sh')
const port = Number(process.env.PB_TEST_PORT || 18397)
const base = `http://127.0.0.1:${port}`
const work = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'someday-pb-'))
const data = join(work, 'data')
const baselineOnly = join(work, 'migrations-1x')
const noHooks = join(work, 'no-hooks')
mkdirSync(baselineOnly)
mkdirSync(noHooks)
cpSync(
  join(root, 'pocketbase', 'pb_migrations', '1765500000_someday_baseline.js'),
  join(baselineOnly, '1765500000_someday_baseline.js'),
)

const ADMIN = { email: 'admin@example.test', password: 'admin-password-123' }
let server = null
let passed = 0

function log(message) {
  console.log(`  ${message}`)
}

function check(condition, message) {
  if (!condition) throw new Error(`FAILED: ${message}`)
  passed += 1
  log(`✓ ${message}`)
}

async function expectStatus(promise, status, message) {
  try {
    await promise
  } catch (error) {
    check(error?.status === status, `${message} (got ${error?.status})`)
    return
  }
  check(false, `${message} (request succeeded)`)
}

async function start(env) {
  const bin = execFileSync(script, ['--bin'], { encoding: 'utf8' }).trim().split('\n').pop()
  execFileSync(bin, ['superuser', 'upsert', ADMIN.email, ADMIN.password, '--dir', data], { stdio: 'ignore' })
  server = spawn(script, [], {
    env: { ...process.env, PB_DATA: data, PB_PORT: String(port), ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  server.stdout.on('data', (chunk) => (output += chunk))
  server.stderr.on('data', (chunk) => (output += chunk))
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`${base}/api/health`)
      if (response.ok) return
    } catch {
      // Not up yet.
    }
    if (server.exitCode !== null) break
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  throw new Error(`PocketBase did not start:\n${output}`)
}

async function stop() {
  if (!server) return
  const exited = new Promise((resolve) => server.once('exit', resolve))
  server.kill('SIGTERM')
  await exited
  server = null
}

function client() {
  const pb = new PocketBase(base)
  pb.autoCancellation(false)
  return pb
}

async function admin() {
  const pb = client()
  await pb.collection('_superusers').authWithPassword(ADMIN.email, ADMIN.password)
  return pb
}

async function signUp(email, name) {
  const pb = client()
  await pb.collection('users').create({ email, name, password: 'password-123', passwordConfirm: 'password-123' })
  await pb.collection('users').authWithPassword(email, 'password-123')
  return pb
}

async function publicGet(key, query = '', tokens = []) {
  const response = await fetch(`${base}/api/someday/u/${key}${query}`, {
    headers: tokens.length ? { 'X-Someday-Claim-Tokens': tokens.join(',') } : {},
  })
  const body = await response.json().catch(() => null)
  return { status: response.status, body }
}

async function claim(key, itemId, name = '') {
  const response = await fetch(`${base}/api/someday/u/${key}/claims`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId, name }),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

async function unclaim(key, itemId, token) {
  const response = await fetch(`${base}/api/someday/u/${key}/claims/${itemId}`, {
    method: 'DELETE',
    headers: token ? { 'X-Someday-Claim-Token': token } : {},
  })
  return response.status
}

async function main() {
  console.log(`\nSomeday backend test (${work})\n`)

  // ---------------------------------------------------------------- 1.x state
  console.log('1.x database')
  await start({ PB_MIGRATIONS: baselineOnly, PB_HOOKS: noHooks })
  const legacy = await signUp('legacy@example.test', 'Lee Legacy')
  const legacyId = legacy.authStore.record.id
  const legacyItem = await legacy.collection('someday_items').create({
    user: legacyId,
    name: 'Old espresso machine',
    price: 450,
    priority: 'high',
    url: 'https://www.example.com/espresso',
    status: 'planned',
  })
  check(legacyItem.url === 'https://www.example.com/espresso', '1.x item created with url')
  await stop()

  // --------------------------------------------------------------- upgrade
  console.log('\nUpgrade to 2.0')
  await start({})
  const su = await admin()
  const upgradedUser = await su.collection('users').getOne(legacyId)
  check(/^[a-z0-9]{12}$/.test(upgradedUser.share_key), 'existing user got a share key')
  const legacyLists = await su.collection('someday_lists').getFullList({ filter: `user = "${legacyId}"` })
  check(legacyLists.length === 1 && legacyLists[0].slug === 'general', 'existing user got a General list')
  const upgradedItem = await su.collection('someday_items').getOne(legacyItem.id)
  check(upgradedItem.list === legacyLists[0].id, 'existing item moved into General')
  check(JSON.stringify(upgradedItem.links) === '["https://www.example.com/espresso"]', 'url became links')
  check(upgradedItem.saving === true, 'existing item flagged saving')
  check(!('url' in upgradedItem), 'old url field removed')

  // --------------------------------------------------------------- accounts
  console.log('\nAccounts and lists')
  const alice = await signUp('alice@example.test', 'Alice Example')
  const aliceId = alice.authStore.record.id
  const aliceKey = alice.authStore.record.share_key
  check(/^[a-z0-9]{12}$/.test(aliceKey), 'new user gets a share key')
  const aliceLists = await alice.collection('someday_lists').getFullList()
  check(aliceLists.length === 1 && aliceLists[0].name === 'General', 'new user gets a General list')
  const general = aliceLists[0]

  const kitchen = await alice.collection('someday_lists').create({ user: aliceId, name: 'Kitchen', slug: 'kitchen' })
  const books = await alice.collection('someday_lists').create({ user: aliceId, name: 'Books', slug: 'books' })
  await expectStatus(
    alice.collection('someday_lists').create({ user: aliceId, name: 'Kitchen 2', slug: 'kitchen' }),
    400,
    'list slugs are unique per user',
  )
  await alice.collection('someday_settings').create({ user: aliceId, currency: 'EUR', monthly_budget: 100, strategy: 'priority' })

  const item = (fields) =>
    alice.collection('someday_items').create({ user: aliceId, priority: 'medium', status: 'planned', ...fields })
  const knife = await item({ name: 'Chef knife', price: 80, list: kitchen.id, priority: 'high', notes: 'secret note', details: '8 inch', links: ['https://www.amazon.com/dp/knife'] })
  const pan = await item({ name: 'Cast iron pan', price: 40, list: kitchen.id, priority: 'low' })
  const novel = await item({ name: 'A novel', price: 20, list: books.id })
  const hidden = await item({ name: 'Private thing', price: 10, list: general.id, private: true })
  const bought = await item({ name: 'Already bought', price: 15, list: general.id, status: 'purchased' })
  check(Boolean(knife.id && pan.id && novel.id && hidden.id && bought.id), 'owner can create items in own lists')
  await expectStatus(item({ name: 'No list', price: 5 }), 400, 'items require a list')

  // --------------------------------------------------------------- rules
  console.log('\nAccess rules')
  const bob = await signUp('bob@example.test', 'Bob')
  const bobId = bob.authStore.record.id
  const bobLists = await bob.collection('someday_lists').getFullList()
  await expectStatus(
    bob.collection('someday_items').create({ user: bobId, name: 'Sneaky', price: 1, list: kitchen.id }),
    400,
    "can't create an item in someone else's list",
  )
  const bobItem = await bob.collection('someday_items').create({ user: bobId, name: 'Bob thing', price: 5, list: bobLists[0].id })
  await expectStatus(
    bob.collection('someday_items').update(bobItem.id, { list: kitchen.id }),
    404,
    "can't move an item into someone else's list",
  )
  await expectStatus(
    bob.collection('someday_items').update(bobItem.id, { user: aliceId }),
    404,
    "can't hand an item to another user",
  )
  check((await bob.collection('someday_items').getFullList()).length === 1, "can't see other users' items")
  await expectStatus(
    bob.collection('someday_savings').create({ user: bobId, item: knife.id, amount: 5, date: '2026-12-01 12:00:00.000Z' }),
    400,
    "can't log savings against someone else's item",
  )
  await expectStatus(alice.collection('someday_claims').getList(1, 1), 403, 'owner cannot list claims through the API')

  // --------------------------------------------------------------- public route
  console.log('\nPublic gift route')
  let page = await publicGet(aliceKey)
  check(page.status === 200, 'public link works without an account')
  check(page.body.owner.name === 'Alice' && page.body.currency === 'EUR', 'shows first name and currency')
  const names = page.body.items.map((entry) => entry.name)
  check(names.length === 3 && !names.includes('Private thing') && !names.includes('Already bought'), 'private and bought items are hidden')
  check(names[0] === 'Chef knife', 'sorted by priority')
  const publicKnife = page.body.items.find((entry) => entry.id === knife.id)
  check(!('notes' in publicKnife) && !('user' in publicKnife) && !('list' in publicKnife), 'private fields are never sent')
  check(publicKnife.details === '8 inch' && publicKnife.links[0] === 'https://www.amazon.com/dp/knife', 'details and links are sent')

  page = await publicGet(aliceKey, '?lists=kitchen')
  check(page.body.items.length === 2, 'lists filter')
  page = await publicGet(aliceKey, '?lists=kitchen,books&max=50')
  check(page.body.items.map((entry) => entry.name).sort().join('|') === 'A novel|Cast iron pan', 'lists + max filter')
  page = await publicGet(aliceKey, '?lists=nope')
  check(page.body.items.length === 0, 'unknown list shows nothing')
  check((await publicGet('zzzzzzzzzzzz')).status === 404, 'unknown key is 404')
  check((await publicGet('../../etc')).status === 404, 'malformed key is 404')

  // --------------------------------------------------------------- claims
  console.log('\nClaims')
  const first = await claim(aliceKey, knife.id, 'Mom')
  check(first.status === 201 && first.body.token.length === 40, 'anyone can claim')
  check((await claim(aliceKey, knife.id, 'Dad')).status === 409, 'a second claim is rejected')
  check((await claim(aliceKey, hidden.id)).status === 404, "private items can't be claimed")
  check((await claim(aliceKey, bobItem.id)).status === 404, "another owner's item can't be claimed via this link")

  page = await publicGet(aliceKey)
  let claimed = page.body.items.find((entry) => entry.id === knife.id)
  check(claimed.claimed === true && claimed.claimedByYou === false, 'others see it claimed')
  page = await publicGet(aliceKey, '', [first.body.token])
  claimed = page.body.items.find((entry) => entry.id === knife.id)
  check(claimed.claimedByYou === true, 'the claimer sees it as theirs')
  check(claimed.claimedBy === 'Mom', 'other givers see who claimed it')
  check(!('token_hash' in claimed) && !('token' in claimed), 'claim tokens are never sent')

  check((await unclaim(aliceKey, knife.id, '')) === 403, 'undo needs the token')
  check((await unclaim(aliceKey, knife.id, 'x'.repeat(40))) === 403, 'undo rejects a wrong token')
  check((await unclaim(aliceKey, knife.id, first.body.token)) === 204, 'undo with the token works')
  page = await publicGet(aliceKey)
  check(!page.body.items.find((entry) => entry.id === knife.id).claimed, 'item is unclaimed again')

  await claim(aliceKey, pan.id, 'Aunt')
  check((await su.collection('someday_claims').getFullList()).length === 1, 'claim stored')
  await alice.collection('someday_items').update(pan.id, { status: 'received' })
  check((await su.collection('someday_claims').getFullList()).length === 0, 'claim cleared when item is received')
  page = await publicGet(aliceKey)
  check(!page.body.items.some((entry) => entry.id === pan.id), 'received item leaves the public page')

  // --------------------------------------------------------------- images
  console.log('\nImages')
  const form = new FormData()
  const png = Uint8Array.from(
    Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'),
  )
  form.append('image', new Blob([png], { type: 'image/png' }), 'pixel.png')
  await alice.collection('someday_items').update(novel.id, form)
  page = await publicGet(aliceKey)
  const imagePath = page.body.items.find((entry) => entry.id === novel.id).image
  check(imagePath.startsWith('/api/files/'), 'public item exposes its image path')
  check((await fetch(`${base}${imagePath}?thumb=400x400`)).ok, 'image loads without an account')

  // --------------------------------------------------------------- lists & keys
  console.log('\nLists and share keys')
  await expectStatus(alice.collection('someday_lists').delete(kitchen.id), 400, "can't delete a list that still has items")
  await alice.collection('someday_items').update(knife.id, { list: general.id })
  await alice.collection('someday_items').update(pan.id, { list: general.id })
  await alice.collection('someday_lists').delete(kitchen.id)
  check(true, 'list deletes once its items are moved')

  await alice.collection('users').update(aliceId, { share_key: 'newkey000000abc' })
  check((await publicGet(aliceKey)).status === 404, 'regenerating the share key breaks old links')
  check((await publicGet('newkey000000abc')).status === 200, 'the new key works')
  await expectStatus(
    bob.collection('users').update(bobId, { share_key: 'newkey000000abc' }),
    400,
    'share keys are unique',
  )

  console.log(`\nAll ${passed} checks passed.\n`)
}

main()
  .catch((error) => {
    console.error(`\n${error.stack || error.message}\n`)
    process.exitCode = 1
  })
  .finally(async () => {
    await stop()
    if (!process.env.KEEP_PB_TEST) rmSync(work, { recursive: true, force: true })
  })
