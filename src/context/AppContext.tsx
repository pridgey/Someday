import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { AppData, Item, ItemInput, ItemPatch, List, Saving, SavingInput, Settings } from '../types'
import { DEFAULT_SETTINGS } from '../types'
import { todayISO } from '../lib/dates'
import {
  clearLegacyData,
  normalizeSettings,
  parseImport,
  readLegacyData,
  type LegacyData,
} from '../lib/storage'
import * as api from '../lib/pocketbase'
import { friendlyError } from '../lib/pocketbase'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

interface AppContextValue {
  /** True once the signed-in user's data has loaded. */
  ready: boolean
  loadError: string
  reload: () => Promise<void>
  lists: List[]
  items: Item[]
  savings: Saving[]
  settings: Settings
  addItem: (input: ItemInput) => Promise<Item>
  updateItem: (id: string, patch: ItemPatch) => Promise<void>
  deleteItem: (id: string) => Promise<void>
  markPurchased: (id: string) => Promise<void>
  markReceived: (id: string) => Promise<void>
  reopenItem: (id: string) => Promise<void>
  addSaving: (input: SavingInput) => Promise<Saving>
  deleteSaving: (id: string) => Promise<void>
  updateSettings: (patch: Partial<Settings>) => Promise<void>
  addList: (name: string) => Promise<List>
  renameList: (id: string, name: string) => Promise<void>
  /** Moves the list's items to `moveTo`, then deletes the list. */
  deleteList: (id: string, moveTo: string) => Promise<void>
  importBackup: (raw: string) => Promise<{ items: number; savings: number }>
  exportData: () => AppData
  clearAll: () => Promise<void>
  /** Items found in this browser from Someday 1.x. */
  legacyCount: number
  importLegacy: () => Promise<{ items: number; savings: number }>
  dismissLegacy: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

const emptyData: AppData = { lists: [], items: [], savings: [], settings: { ...DEFAULT_SETTINGS } }

function upsert<T extends { id: string }>(rows: T[], row: T, prepend = false): T[] {
  const index = rows.findIndex((entry) => entry.id === row.id)
  if (index === -1) return prepend ? [row, ...rows] : [...rows, row]
  const next = rows.slice()
  next[index] = row
  return next
}

function remove<T extends { id: string }>(rows: T[], id: string): T[] {
  return rows.filter((entry) => entry.id !== id)
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { user, updateName } = useAuth()
  const { toast } = useToast()
  const userId = user?.id ?? ''
  const [data, setData] = useState<AppData>(emptyData)
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [legacy, setLegacy] = useState<LegacyData>(() => readLegacyData())
  const settingsRef = useRef<Settings>({ ...DEFAULT_SETTINGS })
  const settingsRecordIdRef = useRef<string | null>(null)
  const settingsTimerRef = useRef<number | null>(null)
  const dataRef = useRef<AppData>(emptyData)
  dataRef.current = data

  const load = useCallback(async (id: string) => {
    const loaded = await api.loadAll(id)
    settingsRecordIdRef.current = loaded.settingsRecordId
    settingsRef.current = loaded.settings
    setData({ lists: loaded.lists, items: loaded.items, savings: loaded.savings, settings: loaded.settings })
  }, [])

  // Load the account's data and keep it live while signed in.
  useEffect(() => {
    setData(emptyData)
    setReady(false)
    setLoadError('')
    settingsRecordIdRef.current = null
    if (!userId) return

    let active = true
    let unsubscribe: (() => void) | null = null

    async function start() {
      try {
        await load(userId)
        if (!active) return
        setReady(true)
      } catch (error) {
        if (active) setLoadError(friendlyError(error))
        return
      }
      try {
        const off = await api.subscribe({
          item: (action, item) =>
            setData((current) => ({
              ...current,
              items: action === 'delete' ? remove(current.items, item.id) : upsert(current.items, item),
              savings:
                action === 'delete'
                  ? current.savings.filter((entry) => entry.itemId !== item.id)
                  : current.savings,
            })),
          list: (action, list) =>
            setData((current) => ({
              ...current,
              lists: action === 'delete' ? remove(current.lists, list.id) : upsert(current.lists, list),
            })),
          saving: (action, saving) =>
            setData((current) => ({
              ...current,
              savings:
                action === 'delete' ? remove(current.savings, saving.id) : upsert(current.savings, saving, true),
            })),
          settings: (action, settings, recordId) => {
            if (action === 'delete') return
            settingsRecordIdRef.current = recordId
            // Ignore echoes of our own pending debounced save.
            if (settingsTimerRef.current) return
            settingsRef.current = settings
            setData((current) => ({ ...current, settings }))
          },
        })
        if (active) unsubscribe = off
        else off()
      } catch {
        // Realtime is a nicety; the app still works with reloads.
      }
    }

    void start()
    return () => {
      active = false
      unsubscribe?.()
      if (settingsTimerRef.current) {
        window.clearTimeout(settingsTimerRef.current)
        settingsTimerRef.current = null
      }
    }
  }, [userId, load])

  const reload = useCallback(async () => {
    if (!userId) return
    setLoadError('')
    try {
      await load(userId)
      setReady(true)
    } catch (error) {
      setLoadError(friendlyError(error))
    }
  }, [userId, load])

  const requireUser = useCallback(() => {
    if (!userId) throw new Error('Sign in to continue.')
    return userId
  }, [userId])

  const defaultListId = useCallback(() => {
    const first = dataRef.current.lists[0]
    if (!first) throw new Error('Create a list first.')
    return first.id
  }, [])

  // ---------------------------------------------------------------- items

  const addItem = useCallback(
    async (input: ItemInput) => {
      const created = await api.createItem(requireUser(), {
        ...input,
        listId: input.listId || defaultListId(),
      })
      setData((current) => ({ ...current, items: upsert(current.items, created) }))
      return created
    },
    [requireUser, defaultListId],
  )

  const updateItem = useCallback(
    async (id: string, patch: ItemPatch) => {
      const updated = await api.updateItem(requireUser(), id, patch)
      setData((current) => ({ ...current, items: upsert(current.items, updated) }))
    },
    [requireUser],
  )

  const deleteItem = useCallback(async (id: string) => {
    await api.deleteItem(id)
    setData((current) => ({
      ...current,
      items: remove(current.items, id),
      savings: current.savings.filter((entry) => entry.itemId !== id),
    }))
  }, [])

  const markPurchased = useCallback(
    (id: string) => updateItem(id, { status: 'purchased', purchasedOn: todayISO() }),
    [updateItem],
  )
  const markReceived = useCallback(
    (id: string) => updateItem(id, { status: 'received', purchasedOn: todayISO() }),
    [updateItem],
  )
  const reopenItem = useCallback(
    (id: string) => updateItem(id, { status: 'planned', purchasedOn: null }),
    [updateItem],
  )

  // ---------------------------------------------------------------- savings

  const addSaving = useCallback(
    async (input: SavingInput) => {
      const created = await api.createSaving(requireUser(), input)
      setData((current) => ({ ...current, savings: upsert(current.savings, created, true) }))
      return created
    },
    [requireUser],
  )

  const deleteSaving = useCallback(async (id: string) => {
    await api.deleteSaving(id)
    setData((current) => ({ ...current, savings: remove(current.savings, id) }))
  }, [])

  // ---------------------------------------------------------------- settings

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      const id = requireUser()
      if (patch.name !== undefined && patch.name.trim() !== (user?.name ?? '')) {
        await updateName(patch.name)
      }
      const next = normalizeSettings({ ...settingsRef.current, ...patch })
      settingsRef.current = next
      setData((current) => ({ ...current, settings: next }))
      if (settingsTimerRef.current) window.clearTimeout(settingsTimerRef.current)
      // Debounce quick changes so a blur and a preset click can't race each other.
      settingsTimerRef.current = window.setTimeout(() => {
        void (async () => {
          try {
            settingsRecordIdRef.current = await api.saveSettings(
              id,
              settingsRef.current,
              settingsRecordIdRef.current,
            )
          } catch (error) {
            toast(friendlyError(error), 'error')
          } finally {
            settingsTimerRef.current = null
          }
        })()
      }, 250)
    },
    [requireUser, toast, updateName, user?.name],
  )

  // ---------------------------------------------------------------- lists

  const addList = useCallback(
    async (name: string) => {
      const trimmed = name.trim()
      if (!trimmed) throw new Error('Give the list a name.')
      const slug = api.uniqueSlug(trimmed, dataRef.current.lists.map((list) => list.slug))
      const created = await api.createList(requireUser(), trimmed, slug)
      setData((current) => ({ ...current, lists: upsert(current.lists, created) }))
      return created
    },
    [requireUser],
  )

  const renameList = useCallback(async (id: string, name: string) => {
    const trimmed = name.trim()
    if (!trimmed) throw new Error('Give the list a name.')
    const existing = dataRef.current.lists.find((list) => list.id === id)
    const slug = api.uniqueSlug(trimmed, dataRef.current.lists.map((list) => list.slug), existing?.slug)
    const updated = await api.updateList(id, trimmed, slug)
    setData((current) => ({ ...current, lists: upsert(current.lists, updated) }))
  }, [])

  const deleteList = useCallback(
    async (id: string, moveTo: string) => {
      const owner = requireUser()
      if (id === moveTo) throw new Error('Pick a different list to move things into.')
      const toMove = dataRef.current.items.filter((item) => item.listId === id)
      for (const item of toMove) {
        const updated = await api.updateItem(owner, item.id, { listId: moveTo })
        setData((current) => ({ ...current, items: upsert(current.items, updated) }))
      }
      await api.deleteList(id)
      setData((current) => ({ ...current, lists: remove(current.lists, id) }))
    },
    [requireUser],
  )

  // ---------------------------------------------------------------- import & export

  const importBundle = useCallback(
    async (bundle: { items: Item[]; savings: Saving[]; lists?: Array<{ id: string; name: string }> }) => {
      const owner = requireUser()
      const fallback = defaultListId()
      // Recreate a backup's lists by name, reusing lists that already exist.
      const byOldId = new Map<string, string>()
      for (const list of bundle.lists ?? []) {
        const existing = dataRef.current.lists.find(
          (entry) => entry.name.toLowerCase() === list.name.toLowerCase(),
        )
        if (existing) {
          byOldId.set(list.id, existing.id)
          continue
        }
        const slug = api.uniqueSlug(list.name, dataRef.current.lists.map((entry) => entry.slug))
        const created = await api.createList(owner, list.name, slug)
        dataRef.current = { ...dataRef.current, lists: [...dataRef.current.lists, created] }
        byOldId.set(list.id, created.id)
      }
      const result = await api.importData(owner, bundle, (item) => byOldId.get(item.listId) ?? fallback)
      await load(owner)
      return result
    },
    [requireUser, defaultListId, load],
  )

  const importBackup = useCallback(
    async (raw: string) => {
      const parsed = parseImport(raw)
      return importBundle(parsed)
    },
    [importBundle],
  )

  const exportData = useCallback((): AppData => dataRef.current, [])

  const clearAll = useCallback(async () => {
    const { items } = dataRef.current
    for (const item of items) await api.deleteItem(item.id)
    setData((current) => ({ ...current, items: [], savings: [] }))
  }, [])

  const importLegacy = useCallback(async () => {
    const result = await importBundle({ items: legacy.items, savings: legacy.savings })
    if (legacy.settings && !settingsRecordIdRef.current) {
      const { name: _name, ...rest } = legacy.settings
      await updateSettings(rest)
    }
    clearLegacyData()
    setLegacy({ items: [], savings: [], settings: null })
    return result
  }, [importBundle, legacy, updateSettings])

  const dismissLegacy = useCallback(() => {
    clearLegacyData()
    setLegacy({ items: [], savings: [], settings: null })
  }, [])

  const settings = useMemo(
    () => ({ ...data.settings, name: user?.name ?? data.settings.name }),
    [data.settings, user?.name],
  )

  return (
    <AppContext.Provider
      value={{
        ready,
        loadError,
        reload,
        lists: data.lists,
        items: data.items,
        savings: data.savings,
        settings,
        addItem,
        updateItem,
        deleteItem,
        markPurchased,
        markReceived,
        reopenItem,
        addSaving,
        deleteSaving,
        updateSettings,
        addList,
        renameList,
        deleteList,
        importBackup,
        exportData,
        clearAll,
        legacyCount: legacy.items.length,
        importLegacy,
        dismissLegacy,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used within AppProvider')
  return context
}
