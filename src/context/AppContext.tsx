import type PocketBase from 'pocketbase'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { AppData, Item, ItemInput, Mode, Saving, SavingInput, Settings, UserInfo } from '../types'
import { DEFAULT_SETTINGS } from '../types'
import { todayISO } from '../lib/dates'
import {
  clearLocalData,
  localItemCount,
  normalizeSettings,
  parseImport,
  readLocalData,
  replaceLocalWithSample,
  writeLocalData,
} from '../lib/storage'
import {
  clearSession,
  cloudCounts,
  copyLocalDataToCloud,
  createCloudItem,
  createCloudSaving,
  deleteCloudItem,
  deleteCloudSaving,
  friendlyError,
  getStoredUrl,
  loadCloudData,
  restoreSession,
  saveCloudSettings,
  updateCloudItem,
  authenticate,
  type CloudCounts,
} from '../lib/pocketbase'
import { useToast } from './ToastContext'

interface ConnectResult {
  counts: CloudCounts
  localItems: number
}

interface AppContextValue {
  ready: boolean
  mode: Mode
  user: UserInfo | null
  syncUrl: string
  syncing: boolean
  items: Item[]
  savings: Saving[]
  settings: Settings
  addItem: (input: ItemInput) => Promise<Item>
  updateItem: (id: string, patch: Partial<Item>) => Promise<void>
  deleteItem: (id: string) => Promise<void>
  markPurchased: (id: string) => Promise<void>
  reopenItem: (id: string) => Promise<void>
  addSaving: (input: SavingInput) => Promise<Saving>
  deleteSaving: (id: string) => Promise<void>
  updateSettings: (patch: Partial<Settings>) => Promise<void>
  loadSample: () => void
  importData: (raw: string) => void
  resetAll: () => Promise<void>
  connectCloud: (
    url: string,
    email: string,
    password: string,
    createAccount: boolean,
    name?: string,
  ) => Promise<ConnectResult>
  copyLocalToCloud: () => Promise<{ items: number; savings: number }>
  disconnectCloud: () => void
  refreshCloud: () => Promise<void>
}

const emptyData: AppData = { items: [], savings: [], settings: { ...DEFAULT_SETTINGS } }
const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast()
  const [data, setData] = useState<AppData>(emptyData)
  const [ready, setReady] = useState(false)
  const [mode, setMode] = useState<Mode>('local')
  const [user, setUser] = useState<UserInfo | null>(null)
  const [syncUrl, setSyncUrl] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [settingsRecordId, setSettingsRecordId] = useState<string | null>(null)
  const [client, setClient] = useState<PocketBase | null>(null)
  const settingsRef = useRef<Settings>({ ...DEFAULT_SETTINGS })
  const settingsRecordIdRef = useRef<string | null>(null)
  const settingsTimerRef = useRef<number | null>(null)

  useEffect(() => {
    let active = true
    const local = readLocalData()
    setData(local)
    const storedUrl = getStoredUrl()

    async function boot() {
      if (storedUrl) {
        const session = await restoreSession()
        if (session && active) {
          try {
            const cloud = await loadCloudData(session.pb, session.user)
            if (!active) return
            setClient(session.pb)
            setUser(session.user)
            setSyncUrl(storedUrl)
            setSettingsRecordId(cloud.settingsRecordId)
            settingsRecordIdRef.current = cloud.settingsRecordId
            setData({ items: cloud.items, savings: cloud.savings, settings: cloud.settings })
            setMode('cloud')
          } catch {
            // Fall back to local data when the cloud cannot be reached at boot.
          }
        }
      }
      if (active) setReady(true)
    }

    void boot()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    settingsRef.current = data.settings
  }, [data.settings])

  useEffect(() => {
    settingsRecordIdRef.current = settingsRecordId
  }, [settingsRecordId])

  useEffect(() => {
    if (!ready) return
    if (mode === 'local') writeLocalData(data)
  }, [data, mode, ready])

  useEffect(() => {
    return () => {
      if (settingsTimerRef.current) window.clearTimeout(settingsTimerRef.current)
    }
  }, [])

  const requireCloud = useCallback(() => {
    if (!client || !user) throw new Error('Reconnect to PocketBase to continue.')
    return { client, user }
  }, [client, user])

  const addItem = useCallback(
    async (input: ItemInput): Promise<Item> => {
      if (mode === 'cloud') {
        const { client: pb, user: cloudUser } = requireCloud()
        const created = await createCloudItem(pb, cloudUser, {
          ...input,
          status: 'planned',
          purchasedOn: null,
        })
        setData((current) => ({ ...current, items: [...current.items, created] }))
        return created
      }
      const now = new Date().toISOString()
      const created: Item = {
        id: crypto.randomUUID(),
        ...input,
        status: 'planned',
        purchasedOn: null,
        createdAt: now,
        updatedAt: now,
      }
      setData((current) => ({ ...current, items: [...current.items, created] }))
      return created
    },
    [mode, requireCloud],
  )

  const updateItem = useCallback(
    async (id: string, patch: Partial<Item>): Promise<void> => {
      if (mode === 'cloud') {
        const { client: pb, user: cloudUser } = requireCloud()
        const updated = await updateCloudItem(pb, cloudUser, id, patch)
        setData((current) => ({
          ...current,
          items: current.items.map((item) => (item.id === id ? updated : item)),
        }))
        return
      }
      setData((current) => ({
        ...current,
        items: current.items.map((item) =>
          item.id === id ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item,
        ),
      }))
    },
    [mode, requireCloud],
  )

  const deleteItem = useCallback(
    async (id: string): Promise<void> => {
      if (mode === 'cloud') {
        const { client: pb } = requireCloud()
        await deleteCloudItem(pb, id)
      }
      setData((current) => ({
        ...current,
        items: current.items.filter((item) => item.id !== id),
        savings: current.savings.filter((entry) => entry.itemId !== id),
      }))
    },
    [mode, requireCloud],
  )

  const markPurchased = useCallback(
    async (id: string): Promise<void> => {
      await updateItem(id, { status: 'purchased', purchasedOn: todayISO() })
    },
    [updateItem],
  )

  const reopenItem = useCallback(
    async (id: string): Promise<void> => {
      await updateItem(id, { status: 'planned', purchasedOn: null })
    },
    [updateItem],
  )

  const addSaving = useCallback(
    async (input: SavingInput): Promise<Saving> => {
      if (mode === 'cloud') {
        const { client: pb, user: cloudUser } = requireCloud()
        const created = await createCloudSaving(pb, cloudUser, input)
        setData((current) => ({ ...current, savings: [created, ...current.savings] }))
        return created
      }
      const created: Saving = {
        id: crypto.randomUUID(),
        ...input,
        createdAt: new Date().toISOString(),
      }
      setData((current) => ({ ...current, savings: [created, ...current.savings] }))
      return created
    },
    [mode, requireCloud],
  )

  const deleteSaving = useCallback(
    async (id: string): Promise<void> => {
      if (mode === 'cloud') {
        const { client: pb } = requireCloud()
        await deleteCloudSaving(pb, id)
      }
      setData((current) => ({
        ...current,
        savings: current.savings.filter((entry) => entry.id !== id),
      }))
    },
    [mode, requireCloud],
  )

  const updateSettings = useCallback(
    async (patch: Partial<Settings>): Promise<void> => {
      const next = normalizeSettings({ ...settingsRef.current, ...patch })
      settingsRef.current = next
      setData((current) => ({ ...current, settings: next }))
      if (mode === 'cloud') {
        if (settingsTimerRef.current) window.clearTimeout(settingsTimerRef.current)
        // Debounce quick changes so a blur + preset click cannot race each other.
        settingsTimerRef.current = window.setTimeout(() => {
          void (async () => {
            try {
              const { client: pb, user: cloudUser } = requireCloud()
              const id = await saveCloudSettings(
                pb,
                cloudUser,
                settingsRef.current,
                settingsRecordIdRef.current,
              )
              settingsRecordIdRef.current = id
              setSettingsRecordId(id)
            } catch (error) {
              toast(friendlyError(error), 'error')
            }
          })()
        }, 250)
      }
    },
    [mode, requireCloud, toast],
  )

  const loadSample = useCallback(() => {
    if (mode === 'cloud') {
      toast('Switch to your local workspace to explore the sample list.', 'info')
      return
    }
    const sample = replaceLocalWithSample()
    setData(sample)
    toast('A sample wishlist is ready to explore.')
  }, [mode, toast])

  const importData = useCallback(
    (raw: string) => {
      if (mode === 'cloud') {
        toast('Import is available in your local workspace.', 'info')
        return
      }
      try {
        const imported = parseImport(raw)
        setData(imported)
        writeLocalData(imported)
        toast(`Imported ${imported.items.length} items.`)
      } catch (error) {
        toast(error instanceof Error ? error.message : 'Could not import that file.', 'error')
      }
    },
    [mode, toast],
  )

  const resetAll = useCallback(async (): Promise<void> => {
    if (mode === 'cloud') {
      const { client: pb } = requireCloud()
      await Promise.all(
        data.savings.map((entry) => pb.collection('someday_savings').delete(entry.id)),
      )
      await Promise.all(data.items.map((item) => pb.collection('someday_items').delete(item.id)))
      setData((current) => ({ ...current, items: [], savings: [] }))
      toast('Your cloud list has been cleared.')
      return
    }
    clearLocalData()
    setData({ items: [], savings: [], settings: { ...DEFAULT_SETTINGS } })
    toast('Your local workspace has been reset.')
  }, [data.items, data.savings, mode, requireCloud, toast])

  const connectCloud = useCallback(
    async (
      url: string,
      email: string,
      password: string,
      createAccount: boolean,
      name = '',
    ): Promise<ConnectResult> => {
      setSyncing(true)
      try {
        const { pb, user: cloudUser } = await authenticate(url, email, password, createAccount, name)
        const counts = await cloudCounts(pb, cloudUser)
        const cloud = await loadCloudData(pb, cloudUser)
        setClient(pb)
        setUser(cloudUser)
        setSyncUrl(getStoredUrl())
        setSettingsRecordId(cloud.settingsRecordId)
        settingsRecordIdRef.current = cloud.settingsRecordId
        setData({ items: cloud.items, savings: cloud.savings, settings: cloud.settings })
        setMode('cloud')
        return { counts, localItems: localItemCount() }
      } finally {
        setSyncing(false)
      }
    },
    [],
  )

  const copyLocalToCloud = useCallback(async (): Promise<{ items: number; savings: number }> => {
    const { client: pb, user: cloudUser } = requireCloud()
    const local = readLocalData()
    const result = await copyLocalDataToCloud(pb, cloudUser, local)
    const cloud = await loadCloudData(pb, cloudUser)
    setSettingsRecordId(cloud.settingsRecordId)
    settingsRecordIdRef.current = cloud.settingsRecordId
    setData({ items: cloud.items, savings: cloud.savings, settings: cloud.settings })
    return result
  }, [requireCloud])

  const disconnectCloud = useCallback(() => {
    if (settingsTimerRef.current) window.clearTimeout(settingsTimerRef.current)
    clearSession()
    setClient(null)
    setUser(null)
    setSyncUrl('')
    setSettingsRecordId(null)
    setMode('local')
    const local = readLocalData()
    setData(local)
    toast('Back in your local workspace.')
  }, [toast])

  const refreshCloud = useCallback(async (): Promise<void> => {
    const { client: pb, user: cloudUser } = requireCloud()
    setSyncing(true)
    try {
      const cloud = await loadCloudData(pb, cloudUser)
      setSettingsRecordId(cloud.settingsRecordId)
      settingsRecordIdRef.current = cloud.settingsRecordId
      setData({ items: cloud.items, savings: cloud.savings, settings: cloud.settings })
    } finally {
      setSyncing(false)
    }
  }, [requireCloud])

  return (
    <AppContext.Provider
      value={{
        ready,
        mode,
        user,
        syncUrl,
        syncing,
        items: data.items,
        savings: data.savings,
        settings: data.settings,
        addItem,
        updateItem,
        deleteItem,
        markPurchased,
        reopenItem,
        addSaving,
        deleteSaving,
        updateSettings,
        loadSample,
        importData,
        resetAll,
        connectCloud,
        copyLocalToCloud,
        disconnectCloud,
        refreshCloud,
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
