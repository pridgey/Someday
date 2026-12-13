/// <reference path="../pb_data/types.d.ts" />
// Someday 1.x baseline. Creates the original three collections when they are
// missing (fresh local databases). Instances that were set up with the old
// setup script already have them, and this migration leaves them untouched.
migrate((app) => {
  const baseline = [
    {
      "id": "pbc_smditems001",
      "name": "someday_items",
      "type": "base",
      "system": false,
      "listRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "viewRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "createRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "updateRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "deleteRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "fields": [
        {
          "autogeneratePattern": "",
          "help": "",
          "hidden": false,
          "max": 120,
          "min": 1,
          "name": "name",
          "pattern": "",
          "presentable": true,
          "primaryKey": false,
          "required": true,
          "system": false,
          "type": "text",
          "id": "fld_item_name01"
        },
        {
          "help": "",
          "hidden": false,
          "max": null,
          "min": 0,
          "name": "price",
          "onlyInt": false,
          "presentable": false,
          "required": true,
          "system": false,
          "type": "number",
          "id": "fld_item_price1"
        },
        {
          "autogeneratePattern": "",
          "help": "",
          "hidden": false,
          "max": 40,
          "min": 0,
          "name": "category",
          "pattern": "",
          "presentable": false,
          "primaryKey": false,
          "required": false,
          "system": false,
          "type": "text",
          "id": "fld_item_cat001"
        },
        {
          "help": "",
          "hidden": false,
          "maxSelect": 1,
          "name": "priority",
          "presentable": false,
          "required": false,
          "system": false,
          "type": "select",
          "values": [
            "high",
            "medium",
            "low"
          ],
          "id": "fld_item_prio01"
        },
        {
          "help": "",
          "hidden": false,
          "max": "",
          "min": "",
          "name": "target_month",
          "presentable": false,
          "required": false,
          "system": false,
          "type": "date",
          "id": "fld_item_targ01"
        },
        {
          "exceptDomains": [],
          "help": "",
          "hidden": false,
          "name": "url",
          "onlyDomains": [],
          "presentable": false,
          "required": false,
          "system": false,
          "type": "url",
          "id": "fld_item_url001"
        },
        {
          "autogeneratePattern": "",
          "help": "",
          "hidden": false,
          "max": 5000,
          "min": 0,
          "name": "notes",
          "pattern": "",
          "presentable": false,
          "primaryKey": false,
          "required": false,
          "system": false,
          "type": "text",
          "id": "fld_item_note01"
        },
        {
          "help": "",
          "hidden": false,
          "maxSelect": 1,
          "name": "status",
          "presentable": false,
          "required": false,
          "system": false,
          "type": "select",
          "values": [
            "planned",
            "purchased"
          ],
          "id": "fld_item_stat01"
        },
        {
          "help": "",
          "hidden": false,
          "max": "",
          "min": "",
          "name": "purchased_on",
          "presentable": false,
          "required": false,
          "system": false,
          "type": "date",
          "id": "fld_item_purch1"
        },
        {
          "cascadeDelete": true,
          "collectionId": "_pb_users_auth_",
          "help": "",
          "hidden": false,
          "maxSelect": 1,
          "minSelect": 0,
          "name": "user",
          "presentable": false,
          "required": true,
          "system": false,
          "type": "relation",
          "id": "fld_item_user01"
        },
        {
          "name": "created",
          "type": "autodate",
          "system": false,
          "onCreate": true,
          "onUpdate": false,
          "hidden": false,
          "id": "fld_item_crea01"
        },
        {
          "name": "updated",
          "type": "autodate",
          "system": false,
          "onCreate": true,
          "onUpdate": true,
          "hidden": false,
          "id": "fld_item_upda01"
        }
      ],
      "indexes": [
        "CREATE INDEX idx_someday_items_user ON someday_items (user)"
      ]
    },
    {
      "id": "pbc_smdsavings1",
      "name": "someday_savings",
      "type": "base",
      "system": false,
      "listRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "viewRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "createRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "updateRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "deleteRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "fields": [
        {
          "help": "",
          "hidden": false,
          "max": null,
          "min": 0,
          "name": "amount",
          "onlyInt": false,
          "presentable": false,
          "required": true,
          "system": false,
          "type": "number",
          "id": "fld_sav_amount1"
        },
        {
          "help": "",
          "hidden": false,
          "max": "",
          "min": "",
          "name": "date",
          "presentable": false,
          "required": false,
          "system": false,
          "type": "date",
          "id": "fld_sav_date001"
        },
        {
          "autogeneratePattern": "",
          "help": "",
          "hidden": false,
          "max": 500,
          "min": 0,
          "name": "note",
          "pattern": "",
          "presentable": false,
          "primaryKey": false,
          "required": false,
          "system": false,
          "type": "text",
          "id": "fld_sav_note001"
        },
        {
          "cascadeDelete": true,
          "collectionId": "pbc_smditems001",
          "help": "",
          "hidden": false,
          "maxSelect": 1,
          "minSelect": 0,
          "name": "item",
          "presentable": false,
          "required": true,
          "system": false,
          "type": "relation",
          "id": "fld_sav_item001"
        },
        {
          "cascadeDelete": true,
          "collectionId": "_pb_users_auth_",
          "help": "",
          "hidden": false,
          "maxSelect": 1,
          "minSelect": 0,
          "name": "user",
          "presentable": false,
          "required": true,
          "system": false,
          "type": "relation",
          "id": "fld_sav_user001"
        },
        {
          "name": "created",
          "type": "autodate",
          "system": false,
          "onCreate": true,
          "onUpdate": false,
          "hidden": false,
          "id": "fld_sav_crea001"
        },
        {
          "name": "updated",
          "type": "autodate",
          "system": false,
          "onCreate": true,
          "onUpdate": true,
          "hidden": false,
          "id": "fld_sav_upda001"
        }
      ],
      "indexes": [
        "CREATE INDEX idx_someday_savings_user ON someday_savings (user)",
        "CREATE INDEX idx_someday_savings_item ON someday_savings (item)"
      ]
    },
    {
      "id": "pbc_smdsettings",
      "name": "someday_settings",
      "type": "base",
      "system": false,
      "listRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "viewRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "createRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "updateRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "deleteRule": "@request.auth.id != \"\" && user = @request.auth.id",
      "fields": [
        {
          "autogeneratePattern": "",
          "help": "",
          "hidden": false,
          "max": 80,
          "min": 0,
          "name": "name",
          "pattern": "",
          "presentable": false,
          "primaryKey": false,
          "required": false,
          "system": false,
          "type": "text",
          "id": "fld_set_name001"
        },
        {
          "autogeneratePattern": "",
          "help": "",
          "hidden": false,
          "max": 8,
          "min": 0,
          "name": "currency",
          "pattern": "",
          "presentable": false,
          "primaryKey": false,
          "required": false,
          "system": false,
          "type": "text",
          "id": "fld_set_curr001"
        },
        {
          "help": "",
          "hidden": false,
          "max": null,
          "min": 0,
          "name": "monthly_budget",
          "onlyInt": false,
          "presentable": false,
          "required": false,
          "system": false,
          "type": "number",
          "id": "fld_set_budg001"
        },
        {
          "help": "",
          "hidden": false,
          "maxSelect": 1,
          "name": "strategy",
          "presentable": false,
          "required": false,
          "system": false,
          "type": "select",
          "values": [
            "priority",
            "deadline",
            "balanced"
          ],
          "id": "fld_set_stra001"
        },
        {
          "cascadeDelete": true,
          "collectionId": "_pb_users_auth_",
          "help": "",
          "hidden": false,
          "maxSelect": 1,
          "minSelect": 0,
          "name": "user",
          "presentable": false,
          "required": true,
          "system": false,
          "type": "relation",
          "id": "fld_set_user001"
        },
        {
          "name": "created",
          "type": "autodate",
          "system": false,
          "onCreate": true,
          "onUpdate": false,
          "hidden": false,
          "id": "fld_set_crea001"
        },
        {
          "name": "updated",
          "type": "autodate",
          "system": false,
          "onCreate": true,
          "onUpdate": true,
          "hidden": false,
          "id": "fld_set_upda001"
        }
      ],
      "indexes": [
        "CREATE UNIQUE INDEX idx_someday_settings_user ON someday_settings (user)"
      ]
    }
  ]

  for (const definition of baseline) {
    let exists = true
    try {
      app.findCollectionByNameOrId(definition.name)
    } catch (_) {
      exists = false
    }
    if (!exists) app.importCollections([definition], false)
  }
}, (_app) => {
  // Never drop user data on rollback.
})
