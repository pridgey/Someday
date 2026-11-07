import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Item } from '../types'
import { ItemForm } from '../components/ItemForm'
import { SavingForm } from '../components/SavingForm'

type ItemSheet = { type: 'add' } | { type: 'edit'; item: Item } | null

interface UiContextValue {
  openAddItem: () => void
  openEditItem: (item: Item) => void
  openSaving: (itemId?: string) => void
}

const UiContext = createContext<UiContextValue | null>(null)

export function UiProvider({ children }: { children: ReactNode }) {
  const [itemSheet, setItemSheet] = useState<ItemSheet>(null)
  const [savingSheet, setSavingSheet] = useState<{ itemId?: string } | null>(null)

  const value = useMemo<UiContextValue>(
    () => ({
      openAddItem: () => setItemSheet({ type: 'add' }),
      openEditItem: (item: Item) => setItemSheet({ type: 'edit', item }),
      openSaving: (itemId?: string) => setSavingSheet({ itemId }),
    }),
    [],
  )

  return (
    <UiContext.Provider value={value}>
      {children}
      {itemSheet && (
        <ItemForm
          item={itemSheet.type === 'edit' ? itemSheet.item : undefined}
          onClose={() => setItemSheet(null)}
        />
      )}
      {savingSheet && (
        <SavingForm initialItemId={savingSheet.itemId} onClose={() => setSavingSheet(null)} />
      )}
    </UiContext.Provider>
  )
}

export function useUi(): UiContextValue {
  const context = useContext(UiContext)
  if (!context) throw new Error('useUi must be used within UiProvider')
  return context
}
