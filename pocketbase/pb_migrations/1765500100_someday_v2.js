/// <reference path="../pb_data/types.d.ts" />
// Someday 2.0: lists, share keys, richer items, and gift claims.
//
// Additive for existing data:
// - every user gets a share key and a "General" list;
// - existing items move into General, their `url` becomes `links`, and they
//   are flagged `saving` (every 1.x item was a savings item);
// - claims are created only by pb_hooks/someday.pb.js and are unreadable through the API.
migrate((app) => {
  const OWNER = '@request.auth.id != "" && user = @request.auth.id'
  const SAME_USER_ON_UPDATE = '(@request.body.user:isset = false || @request.body.user = @request.auth.id)'

  const users = app.findCollectionByNameOrId('users')
  const items = app.findCollectionByNameOrId('someday_items')
  const savings = app.findCollectionByNameOrId('someday_savings')
  const settingsCol = app.findCollectionByNameOrId('someday_settings')

  // ---------- users.share_key ----------
  if (!users.fields.getByName('share_key')) {
    users.fields.add(new TextField({
      name: 'share_key',
      min: 12,
      max: 32,
      pattern: '^[a-z0-9]+$',
      autogeneratePattern: '[a-z0-9]{12}',
    }))
    users.indexes.push('CREATE UNIQUE INDEX idx_users_share_key ON users (share_key) WHERE share_key != \'\'')
    app.save(users)
  }
  for (const user of app.findAllRecords('users')) {
    if (!user.getString('share_key')) {
      user.set('share_key', $security.randomStringWithAlphabet(12, 'abcdefghijklmnopqrstuvwxyz0123456789'))
      app.saveNoValidate(user)
    }
  }

  // ---------- someday_lists ----------
  const lists = new Collection({
    type: 'base',
    name: 'someday_lists',
    listRule: OWNER,
    viewRule: OWNER,
    createRule: OWNER,
    updateRule: `${OWNER} && ${SAME_USER_ON_UPDATE}`,
    deleteRule: OWNER,
    fields: [
      { name: 'user', type: 'relation', collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
      { name: 'name', type: 'text', min: 1, max: 60, required: true, presentable: true },
      { name: 'slug', type: 'text', min: 1, max: 60, required: true, pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' },
      { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
      { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
    ],
    indexes: [
      'CREATE UNIQUE INDEX idx_someday_lists_user_slug ON someday_lists (user, slug)',
    ],
  })
  app.save(lists)

  // ---------- someday_items ----------
  items.fields.add(new RelationField({
    name: 'list',
    collectionId: lists.id,
    maxSelect: 1,
    cascadeDelete: false,
  }))
  items.fields.add(new JSONField({ name: 'links', maxSize: 20000 }))
  items.fields.add(new TextField({ name: 'details', max: 500 }))
  items.fields.add(new FileField({
    name: 'image',
    maxSelect: 1,
    maxSize: 5 * 1024 * 1024,
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'],
    thumbs: ['400x400', '800x0'],
  }))
  items.fields.add(new URLField({ name: 'image_url' }))
  items.fields.add(new BoolField({ name: 'saving' }))
  items.fields.add(new BoolField({ name: 'private' }))
  items.fields.getByName('status').values = ['planned', 'purchased', 'received']
  items.indexes.push('CREATE INDEX idx_someday_items_list ON someday_items (list)')
  app.save(items)

  // Backfill: one General list per user, then move items into it.
  const generalByUser = {}
  const generalFor = (userId) => {
    if (generalByUser[userId]) return generalByUser[userId]
    let list
    try {
      list = app.findFirstRecordByFilter('someday_lists', 'user = {:user}', { user: userId })
    } catch (_) {
      list = new Record(lists)
      list.set('user', userId)
      list.set('name', 'General')
      list.set('slug', 'general')
      app.save(list)
    }
    generalByUser[userId] = list.id
    return list.id
  }
  for (const user of app.findAllRecords('users')) generalFor(user.id)
  for (const item of app.findAllRecords('someday_items')) {
    item.set('list', generalFor(item.getString('user')))
    const url = item.getString('url')
    item.set('links', url ? [url] : [])
    item.set('saving', true)
    app.saveNoValidate(item)
  }

  // Now that every item has a list, require it and drop the old single url.
  items.fields.getByName('list').required = true
  items.fields.removeByName('url')
  items.createRule = `${OWNER} && list.user = @request.auth.id`
  items.updateRule = `${OWNER} && ${SAME_USER_ON_UPDATE} && (@request.body.list:isset = false || @request.body.list.user = @request.auth.id)`
  app.save(items)

  // ---------- savings must point at your own items ----------
  savings.createRule = `${OWNER} && item.user = @request.auth.id`
  savings.updateRule = `${OWNER} && ${SAME_USER_ON_UPDATE} && (@request.body.item:isset = false || @request.body.item.user = @request.auth.id)`
  app.save(savings)

  settingsCol.updateRule = `${OWNER} && ${SAME_USER_ON_UPDATE}`
  app.save(settingsCol)

  // ---------- someday_claims (hooks only) ----------
  const claims = new Collection({
    type: 'base',
    name: 'someday_claims',
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      { name: 'item', type: 'relation', collectionId: items.id, maxSelect: 1, required: true, cascadeDelete: true },
      { name: 'name', type: 'text', max: 60 },
      { name: 'token_hash', type: 'text', max: 128, hidden: true },
      { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
      { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
    ],
    indexes: [
      'CREATE UNIQUE INDEX idx_someday_claims_item ON someday_claims (item)',
    ],
  })
  app.save(claims)

  // ---------- rate limit the public gift routes ----------
  const settings = app.settings()
  const rules = settings.rateLimits.rules || []
  if (!rules.some((rule) => rule.label === '/api/someday/')) {
    rules.push({ label: '/api/someday/', audience: '', duration: 60, maxRequests: 60 })
    settings.rateLimits.rules = rules
  }
  settings.rateLimits.enabled = true
  app.save(settings)
}, (app) => {
  // Rollback removes the 2.0 collections and fields. Item urls are restored
  // from the first saved link.
  const items = app.findCollectionByNameOrId('someday_items')
  if (!items.fields.getByName('url')) {
    items.fields.add(new URLField({ name: 'url' }))
    app.save(items)
  }
  for (const item of app.findAllRecords('someday_items')) {
    let first = ''
    try {
      const parsed = JSON.parse(item.getString('links') || '[]')
      if (Array.isArray(parsed) && parsed.length) first = String(parsed[0])
    } catch (_) {}
    item.set('url', first)
    if (item.getString('status') === 'received') item.set('status', 'purchased')
    app.saveNoValidate(item)
  }
  for (const name of ['someday_claims']) {
    try { app.delete(app.findCollectionByNameOrId(name)) } catch (_) {}
  }
  const OWNER = '@request.auth.id != "" && user = @request.auth.id'
  items.createRule = OWNER
  items.updateRule = OWNER
  const savings = app.findCollectionByNameOrId('someday_savings')
  savings.createRule = OWNER
  savings.updateRule = OWNER
  app.save(savings)
  const settingsCol = app.findCollectionByNameOrId('someday_settings')
  settingsCol.updateRule = OWNER
  app.save(settingsCol)
  for (const field of ['list', 'links', 'details', 'image', 'image_url', 'saving', 'private']) {
    items.fields.removeByName(field)
  }
  items.indexes = items.indexes.filter((index) => !index.includes('idx_someday_items_list'))
  items.fields.getByName('status').values = ['planned', 'purchased']
  app.save(items)
  try { app.delete(app.findCollectionByNameOrId('someday_lists')) } catch (_) {}
  const users = app.findCollectionByNameOrId('users')
  users.fields.removeByName('share_key')
  users.indexes = users.indexes.filter((index) => !index.includes('idx_users_share_key'))
  app.save(users)
})
