#!/usr/bin/env node
/**
 * Creates the three Someday collections in a PocketBase / PocketHost instance.
 *
 * Usage:
 *   PB_URL=https://your-instance.pockethost.io \
 *   PB_ADMIN_EMAIL=you@example.com \
 *   PB_ADMIN_PASSWORD=your-admin-password \
 *   npm run setup:pocketbase
 *
 * Requires PocketBase 0.23 or newer. The admin password is only held in memory.
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const schemaPath = join(here, '..', 'pocketbase', 'collections.json')

function normalizeUrl(value) {
  let url = String(value || '').trim().replace(/\/+$/, '')
  if (!url) return ''
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`
  return url
}

async function request(base, path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })
  const text = await response.text()
  let body = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = text
  }
  if (!response.ok) {
    const detail =
      body?.message ||
      body?.data?.collections?.message ||
      (typeof body === 'string' ? body : '') ||
      `${response.status} ${response.statusText}`
    throw new Error(detail)
  }
  return body
}

async function authenticate(base, email, password) {
  const attempts = [
    ['/api/collections/_superusers/auth-with-password', { identity: email, password }],
    ['/api/admins/auth-with-password', { identity: email, password }],
  ]
  let lastError
  for (const [path, payload] of attempts) {
    try {
      const result = await request(base, path, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (result?.token) return result.token
    } catch (error) {
      lastError = error
    }
  }
  throw new Error(
    `Could not sign in as a PocketBase superuser. Check the email/password. (${lastError?.message ?? 'unknown error'})`,
  )
}

async function loadDotEnv() {
  try {
    const raw = await readFile(join(process.cwd(), '.env'), 'utf8')
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i)
      if (!match) continue
      const value = match[2].replace(/^['\"]|['\"]$/g, '')
      if (!process.env[match[1]]) process.env[match[1]] = value
    }
  } catch {
    // A .env file is optional.
  }
}

async function main() {
  await loadDotEnv()
  const base = normalizeUrl(process.env.PB_URL)
  const email = process.env.PB_ADMIN_EMAIL
  const password = process.env.PB_ADMIN_PASSWORD

  if (!base || !email || !password) {
    console.error(`
Missing PocketBase details.

Run it like this:

  PB_URL=https://your-instance.pockethost.io \\
  PB_ADMIN_EMAIL=you@example.com \\
  PB_ADMIN_PASSWORD=your-admin-password \\
  npm run setup:pocketbase

You can find the superuser credentials in the PocketHost dashboard.
`)
    process.exit(1)
  }

  console.log(`Connecting to ${base}…`)
  const token = await authenticate(base, email, password)
  const headers = { Authorization: token }

  const existing = await request(base, '/api/collections?perPage=200', { headers })
  const names = new Set((existing?.items ?? []).map((collection) => collection.name))
  const ours = ['someday_items', 'someday_savings', 'someday_settings']
  const alreadyThere = ours.filter((name) => names.has(name))

  if (alreadyThere.length === ours.length) {
    console.log('The Someday collections are already set up. Nothing to do.')
    return
  }
  if (alreadyThere.length > 0) {
    throw new Error(
      `A partial setup exists (${alreadyThere.join(', ')}). Remove those collections in the PocketBase dashboard, then run this command again.`,
    )
  }

  const schema = JSON.parse(await readFile(schemaPath, 'utf8'))
  await request(base, '/api/collections/import', {
    method: 'PUT',
    headers,
    body: JSON.stringify(schema),
  })

  console.log('✓ Created someday_items, someday_savings, and someday_settings.')
  console.log('Open Someday → Settings → PocketBase sync, then create an account or sign in.')
}

main().catch((error) => {
  console.error(`\nSetup failed: ${error.message}\n`)
  process.exit(1)
})
